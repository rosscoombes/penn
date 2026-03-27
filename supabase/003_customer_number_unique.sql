-- Add unique constraint on customer_number for CSV import upserts
ALTER TABLE companies ADD CONSTRAINT companies_customer_number_key UNIQUE (customer_number);
