-- Build 10: appointment scheduling and telemedicine request foundation
CREATE TYPE "ConsultationMode" AS ENUM ('IN_PERSON', 'ONLINE');
ALTER TABLE "Appointment" ADD COLUMN "consultationMode" "ConsultationMode" NOT NULL DEFAULT 'IN_PERSON';
ALTER TABLE "Appointment" ADD COLUMN "meetingUrl" VARCHAR(1000);
