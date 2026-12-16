"""
Tests for individual seat allocation, temporary reservation & expiry, simulated payment
success/failure, duplicate & concurrent seat conflict protection, ownership, and cancellation.
"""

from datetime import timedelta
from decimal import Decimal
import threading

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError, connections, transaction
from django.test import TransactionTestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from flights.models import Flight, FlightSeat, ensure_flight_seats

from .models import Booking

User = get_user_model()


class BookingsSeatAllocationAPITests(APITestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(
            username='alice',
            email='alice@example.com',
            password='StrongPassword123!',
            first_name='Alice',
            last_name='Smith',
            approval_status=User.ApprovalStatus.APPROVED,
        )
        self.user2 = User.objects.create_user(
            username='bob',
            email='bob@example.com',
            password='StrongPassword123!',
            first_name='Bob',
            last_name='Jones',
            approval_status=User.ApprovalStatus.APPROVED,
        )
        self.admin = User.objects.create_superuser(
            username='bookingadmin',
            email='bookingadmin@airbooking.local',
            password='AdminPassword123!',
        )

        dep = timezone.now() + timedelta(days=4)
        self.flight = Flight.objects.create(
            airline_name='AirBooking Airways',
            flight_number='AB404',
            departure_airport='DEL',
            arrival_airport='DXB',
            departure_city='Delhi',
            arrival_city='Dubai',
            departure_datetime=dep,
            arrival_datetime=dep + timedelta(hours=4),
            price=Decimal('2500.00'),
            total_seats=24,
            available_seats=24,
            flight_status=Flight.FlightStatus.ON_TIME,
        )
        ensure_flight_seats(self.flight)

        self.other_flight = Flight.objects.create(
            airline_name='AirBooking Airways',
            flight_number='AB405',
            departure_airport='BOM',
            arrival_airport='BLR',
            departure_city='Mumbai',
            arrival_city='Bengaluru',
            departure_datetime=dep + timedelta(hours=2),
            arrival_datetime=dep + timedelta(hours=4),
            price=Decimal('3000.00'),
            total_seats=18,
            available_seats=18,
            flight_status=Flight.FlightStatus.ON_TIME,
        )
        ensure_flight_seats(self.other_flight)

        self.cancelled_flight = Flight.objects.create(
            airline_name='AirBooking Airways',
            flight_number='AB500',
            departure_airport='DEL',
            arrival_airport='BOM',
            departure_city='Delhi',
            arrival_city='Mumbai',
            departure_datetime=dep + timedelta(hours=3),
            arrival_datetime=dep + timedelta(hours=5),
            price=Decimal('2200.00'),
            total_seats=18,
            available_seats=18,
            flight_status=Flight.FlightStatus.CANCELLED,
        )
        ensure_flight_seats(self.cancelled_flight)

        self.bookings_url = reverse('booking-list-create')

    def test_seat_reservation_extra_legroom_pricing_and_simulated_payment_confirmation(self):
        self.client.force_authenticate(user=self.user1)

        # Reserve 1 Standard seat (2A: +0) and 1 Extra Legroom seat (1A: +500), ignoring forged totals
        create_resp = self.client.post(
            self.bookings_url,
            {
                'flight': self.flight.pk,
                'seat_numbers': ['1A', '2A'],
                'number_of_seats': 2,
                'total_amount': '1.00',
                'payment_status': 'Paid',
                'booking_status': 'Confirmed',
            },
            format='json',
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        booking_data = create_resp.data['booking']
        booking_id = booking_data['id']

        self.assertTrue(booking_data['booking_reference'].startswith('AB-'))
        # 2 * 2500 + 500 (Extra Legroom 1A) = 5500.00
        self.assertEqual(Decimal(booking_data['total_amount']), Decimal('5500.00'))
        self.assertEqual(booking_data['payment_status'], Booking.PaymentStatus.PENDING)
        self.assertEqual(booking_data['booking_status'], Booking.BookingStatus.PENDING)
        self.assertEqual(booking_data['selected_seats'], ['1A', '2A'])
        self.assertIsNotNone(booking_data['reserved_until'])

        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 22)
        self.assertEqual(
            FlightSeat.objects.get(flight=self.flight, seat_number='1A').status,
            FlightSeat.SeatStatus.RESERVED,
        )

        # Complete simulated payment -> Booking Confirmed & seats permanently Occupied
        payment_url = reverse('booking-payment', args=[booking_id])
        pay_resp = self.client.post(payment_url, {}, format='json')
        self.assertEqual(pay_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(pay_resp.data['booking']['payment_status'], Booking.PaymentStatus.PAID)
        self.assertEqual(pay_resp.data['booking']['booking_status'], Booking.BookingStatus.CONFIRMED)
        self.assertIsNone(pay_resp.data['booking']['reserved_until'])

        self.assertEqual(
            FlightSeat.objects.get(flight=self.flight, seat_number='1A').status,
            FlightSeat.SeatStatus.OCCUPIED,
        )
        self.assertEqual(
            FlightSeat.objects.get(flight=self.flight, seat_number='2A').status,
            FlightSeat.SeatStatus.OCCUPIED,
        )

        # Duplicate payment must be rejected
        dup_pay = self.client.post(payment_url, {}, format='json')
        self.assertEqual(dup_pay.status_code, status.HTTP_400_BAD_REQUEST)

        # Same seat on another flight remains independently bookable
        other_resp = self.client.post(
            self.bookings_url,
            {'flight': self.other_flight.pk, 'seat_numbers': ['1A'], 'number_of_seats': 1},
            format='json',
        )
        self.assertEqual(other_resp.status_code, status.HTTP_201_CREATED)

    def test_failed_simulated_payment_releases_seats(self):
        self.client.force_authenticate(user=self.user1)
        create_resp = self.client.post(
            self.bookings_url,
            {'flight': self.flight.pk, 'seat_numbers': ['2B', '2C'], 'number_of_seats': 2},
            format='json',
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        booking_id = create_resp.data['booking']['id']

        fail_resp = self.client.post(
            reverse('booking-payment', args=[booking_id]),
            {'simulate_outcome': 'fail'},
            format='json',
        )
        self.assertEqual(fail_resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(fail_resp.data['booking']['payment_status'], Booking.PaymentStatus.FAILED)
        self.assertEqual(fail_resp.data['booking']['booking_status'], Booking.BookingStatus.CANCELLED)

        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 24)
        self.assertEqual(
            FlightSeat.objects.get(flight=self.flight, seat_number='2B').status,
            FlightSeat.SeatStatus.AVAILABLE,
        )

    def test_expired_reservation_automatically_releases_seats_and_blocks_late_payment(self):
        self.client.force_authenticate(user=self.user1)
        create_resp = self.client.post(
            self.bookings_url,
            {'flight': self.flight.pk, 'seat_numbers': ['3A'], 'number_of_seats': 1},
            format='json',
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        booking_id = create_resp.data['booking']['id']

        past_deadline = timezone.now() - timedelta(minutes=2)
        Booking.objects.filter(pk=booking_id).update(reserved_until=past_deadline)
        FlightSeat.objects.filter(booking_id=booking_id).update(reserved_until=past_deadline)

        # Checking seat map automatically releases expired reservation
        seats_resp = self.client.get(reverse('flight-seats', args=[self.flight.pk]))
        self.assertEqual(seats_resp.status_code, status.HTTP_200_OK)
        seat_3a = next(s for s in seats_resp.data['seats'] if s['seat_number'] == '3A')
        self.assertEqual(seat_3a['status'], FlightSeat.SeatStatus.AVAILABLE)

        # Attempting to pay for expired reservation fails
        late_pay = self.client.post(reverse('booking-payment', args=[booking_id]), {}, format='json')
        self.assertEqual(late_pay.status_code, status.HTTP_400_BAD_REQUEST)

    def test_seat_validation_rejects_mismatches_cross_flight_occupied_and_cancelled(self):
        self.client.force_authenticate(user=self.user1)

        # Missing seats
        self.assertEqual(
            self.client.post(self.bookings_url, {'flight': self.flight.pk}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Passenger count mismatch
        self.assertEqual(
            self.client.post(
                self.bookings_url,
                {'flight': self.flight.pk, 'seat_numbers': ['2A'], 'number_of_seats': 2},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Seat belonging to another flight rejected
        other_seat = FlightSeat.objects.filter(flight=self.other_flight, seat_number='2A').first()
        self.assertEqual(
            self.client.post(
                self.bookings_url,
                {'flight': self.flight.pk, 'seat_ids': [other_seat.pk]},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Cancelled flight rejected
        self.assertEqual(
            self.client.post(
                self.bookings_url,
                {'flight': self.cancelled_flight.pk, 'seat_numbers': ['2A']},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Mark 2D Occupied -> another booking for 2D rejected
        FlightSeat.objects.filter(flight=self.flight, seat_number='2D').update(
            status=FlightSeat.SeatStatus.OCCUPIED
        )
        self.assertEqual(
            self.client.post(
                self.bookings_url,
                {'flight': self.flight.pk, 'seat_numbers': ['2D']},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_booking_ownership_cancellation_releases_seats_and_admin_monitoring(self):
        self.client.force_authenticate(user=self.user1)
        create_resp = self.client.post(
            self.bookings_url,
            {'flight': self.flight.pk, 'seat_numbers': ['3B', '3C'], 'number_of_seats': 2},
            format='json',
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        booking_id = create_resp.data['booking']['id']
        self.client.post(reverse('booking-payment', args=[booking_id]), {}, format='json')

        # user2 cannot view, pay, or cancel user1's booking
        self.client.force_authenticate(user=self.user2)
        self.assertEqual(len(self.client.get(self.bookings_url).data), 0)
        self.assertEqual(
            self.client.get(reverse('booking-detail', args=[booking_id])).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(reverse('booking-payment', args=[booking_id]), {}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(reverse('booking-cancel', args=[booking_id])).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Admin can monitor booking; non-admin cannot
        self.assertEqual(
            self.client.get(reverse('admin-booking-list')).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.client.force_authenticate(user=self.admin)
        admin_list = self.client.get(reverse('admin-booking-list'), {'search': 'AB404'})
        self.assertEqual(admin_list.status_code, status.HTTP_200_OK)
        self.assertEqual(len(admin_list.data), 1)
        self.assertEqual(admin_list.data[0]['selected_seats'], ['3B', '3C'])

        # Cancel confirmed booking -> releases seats back to Available
        self.client.force_authenticate(user=self.user1)
        cancel_resp = self.client.post(reverse('booking-cancel', args=[booking_id]))
        self.assertEqual(cancel_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(cancel_resp.data['booking']['booking_status'], Booking.BookingStatus.CANCELLED)

        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 24)
        self.assertEqual(
            FlightSeat.objects.get(flight=self.flight, seat_number='3B').status,
            FlightSeat.SeatStatus.AVAILABLE,
        )

    def test_booking_model_constraints_and_relationships(self):
        b1 = Booking.objects.create(
            user=self.user1,
            flight=self.flight,
            number_of_seats=1,
            payment_status=Booking.PaymentStatus.PAID,
            booking_status=Booking.BookingStatus.CONFIRMED,
        )
        self.assertEqual(self.user1.bookings.count(), 1)
        self.assertEqual(self.flight.bookings.count(), 1)

        with self.assertRaises(ValidationError):
            Booking(user=self.user1, flight=self.flight, number_of_seats=99).full_clean()

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Booking.objects.create(user=self.user1, flight=self.flight, number_of_seats=0)

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Booking.objects.filter(pk=b1.pk).update(total_amount=Decimal('-10.00'))

        self.client.force_authenticate(user=self.admin)
        self.assertEqual(
            self.client.delete(reverse('admin-flight-detail', args=[self.flight.pk])).status_code,
            status.HTTP_400_BAD_REQUEST,
        )


class BookingConcurrencyTests(TransactionTestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(
            username='conc_u1',
            email='conc_u1@example.com',
            password='StrongPassword123!',
            approval_status=User.ApprovalStatus.APPROVED,
        )
        self.user2 = User.objects.create_user(
            username='conc_u2',
            email='conc_u2@example.com',
            password='StrongPassword123!',
            approval_status=User.ApprovalStatus.APPROVED,
        )
        dep = timezone.now() + timedelta(days=2)
        self.flight = Flight.objects.create(
            airline_name='Conc Air',
            flight_number='CA101',
            departure_airport='DEL',
            arrival_airport='BOM',
            departure_city='Delhi',
            arrival_city='Mumbai',
            departure_datetime=dep,
            arrival_datetime=dep + timedelta(hours=2),
            price=Decimal('3000.00'),
            total_seats=18,
            available_seats=18,
            flight_status=Flight.FlightStatus.ON_TIME,
        )
        ensure_flight_seats(self.flight)
        self.bookings_url = reverse('booking-list-create')

    def test_two_simultaneous_booking_attempts_for_same_seat(self):
        barrier = threading.Barrier(2)
        statuses = []
        lock = threading.Lock()

        def attempt_booking(user):
            client = APIClient()
            client.force_authenticate(user=user)
            try:
                barrier.wait(timeout=5)
                resp = client.post(
                    self.bookings_url,
                    {'flight': self.flight.pk, 'seat_numbers': ['2A'], 'number_of_seats': 1},
                    format='json',
                )
                with lock:
                    statuses.append(resp.status_code)
            finally:
                connections.close_all()

        t1 = threading.Thread(target=attempt_booking, args=(self.user1,))
        t2 = threading.Thread(target=attempt_booking, args=(self.user2,))
        t1.start()
        t2.start()
        t1.join(timeout=15)
        t2.join(timeout=15)

        self.assertEqual(sorted(statuses), [status.HTTP_201_CREATED, status.HTTP_400_BAD_REQUEST])
        self.flight.refresh_from_db()
        self.assertEqual(self.flight.available_seats, 17)
        self.assertEqual(
            FlightSeat.objects.get(flight=self.flight, seat_number='2A').status,
            FlightSeat.SeatStatus.RESERVED,
        )
        self.assertEqual(Booking.objects.filter(flight=self.flight).count(), 1)
