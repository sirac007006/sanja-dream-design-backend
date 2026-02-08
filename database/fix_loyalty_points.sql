-- Fix for loyalty_points_epoxy table
-- Ensure points_earned has a default value of 0

ALTER TABLE loyalty_points_epoxy 
ALTER COLUMN points_earned SET DEFAULT 0;

-- Update any existing NULL values to 0
UPDATE loyalty_points_epoxy 
SET points_earned = 0 
WHERE points_earned IS NULL;

-- Update any existing NULL values in points_spent to 0
UPDATE loyalty_points_epoxy 
SET points_spent = 0 
WHERE points_spent IS NULL;

-- Make both columns NOT NULL with default 0
ALTER TABLE loyalty_points_epoxy 
ALTER COLUMN points_earned SET NOT NULL,
ALTER COLUMN points_spent SET DEFAULT 0,
ALTER COLUMN points_spent SET NOT NULL;
