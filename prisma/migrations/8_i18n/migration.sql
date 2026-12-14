-- Idioma de la interfaz (F14)

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "messageData" JSONB;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "locale" TEXT;
