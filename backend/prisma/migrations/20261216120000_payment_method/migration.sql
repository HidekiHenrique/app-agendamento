-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('debit_card', 'credit_card', 'pix', 'cash');

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "paymentMethod" "PaymentMethod";

