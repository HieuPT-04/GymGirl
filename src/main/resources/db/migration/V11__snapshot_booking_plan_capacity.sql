ALTER TABLE bookings
    ADD COLUMN plan_capacity INTEGER;

UPDATE bookings booking
SET plan_capacity = customer_package.capacity
FROM customer_packages customer_package
WHERE customer_package.id = booking.customer_package_id;

ALTER TABLE bookings
    ALTER COLUMN plan_capacity SET NOT NULL,
    ADD CONSTRAINT chk_bookings_plan_capacity CHECK (plan_capacity > 0);

DROP INDEX idx_bookings_demand;

CREATE INDEX idx_bookings_demand
    ON bookings (
        schedule_week_id,
        branch_id,
        starts_at,
        plan_code,
        plan_capacity,
        status
    );
