from decimal import Decimal
import math

from django.db import migrations

SEAT_COLUMNS = ('A', 'B', 'C', 'D', 'E', 'F')
EXTRA_LEGROOM_SURCHARGE = Decimal('500.00')


def _extra_rows(total_seats: int) -> set[int]:
    total_rows = math.ceil(total_seats / len(SEAT_COLUMNS))
    rows = set()
    if total_seats >= 18:
        rows.add(1)
    if total_rows >= 14:
        rows.add(12)
    return rows


def backfill_seats(apps, schema_editor):
    Flight = apps.get_model('flights', 'Flight')
    FlightSeat = apps.get_model('flights', 'FlightSeat')

    for flight in Flight.objects.all():
        if FlightSeat.objects.filter(flight_id=flight.id).exists():
            continue

        total = flight.total_seats
        available_target = min(max(flight.available_seats, 0), total)
        occupied_needed = total - available_target
        extra_rows = _extra_rows(total)

        seats_to_create = []
        for idx in range(total):
            row_num = (idx // len(SEAT_COLUMNS)) + 1
            col_letter = SEAT_COLUMNS[idx % len(SEAT_COLUMNS)]
            is_extra = row_num in extra_rows
            seats_to_create.append(
                FlightSeat(
                    flight_id=flight.id,
                    seat_number=f'{row_num}{col_letter}',
                    row_number=row_num,
                    column_letter=col_letter,
                    seat_class='Extra Legroom' if is_extra else 'Standard',
                    extra_price=EXTRA_LEGROOM_SURCHARGE if is_extra else Decimal('0.00'),
                    status='Available',
                )
            )

        if occupied_needed > 0:
            keep_front = 2 if available_target >= 6 and (1 in extra_rows) else 0
            occupied_indices = [i for i in range(total) if i >= keep_front][:occupied_needed]
            for i in occupied_indices:
                seats_to_create[i].status = 'Occupied'

        FlightSeat.objects.bulk_create(seats_to_create)


def reverse_backfill(apps, schema_editor):
    FlightSeat = apps.get_model('flights', 'FlightSeat')
    FlightSeat.objects.all().delete()


class Migration(migrations.Migration):

    dependencies = [
        ('flights', '0002_flightseat'),
    ]

    operations = [
        migrations.RunPython(backfill_seats, reverse_backfill),
    ]
