"use client";

import { useState, useTransition } from "react";
import {
  BOOKING_WINDOW_LENGTH_LABELS,
  BOOKING_WINDOW_LENGTH_OPTIONS,
} from "@/lib/availability/booking-window-length";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { saveBookingWindowLengthAction } from "./actions";
import styles from "./schedule-editor.module.css";

/**
 * How far ahead Patients may book — the Booking Window length — and whether
 * the window opens today (Same-day Booking) or tomorrow. Both only limit new
 * bookings, so neither ever collides with existing Appointments.
 */
export function BookingWindowEditor({
  initial,
  initialSameDay,
}: {
  initial: number;
  initialSameDay: boolean;
}) {
  const toast = useToast();
  const [days, setDays] = useState(initial);
  const [sameDay, setSameDay] = useState(initialSameDay);
  const [pending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      const result = await saveBookingWindowLengthAction(days, sameDay);
      if (result.saved) {
        toast.success("Ventana de reservas guardada.");
      } else {
        toast.error(
          result.error ?? "No se pudo guardar la ventana de reservas.",
        );
      }
    });
  }

  return (
    <Card className={styles.durations}>
      <h2 className={styles.durationsTitle}>Ventana de reservas</h2>
      <p className={styles.durationsHint}>
        Los pacientes pueden reservar desde mañana (o desde hoy, si lo
        permitís) hasta el plazo elegido. Los turnos ya agendados no se ven
        afectados.
      </p>
      <div className={styles.durationsGrid}>
        <label className={styles.durationRow}>
          <span>Reservas hasta</span>
          <select
            aria-label="Reservas hasta"
            className={styles.time}
            value={String(days)}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            {BOOKING_WINDOW_LENGTH_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {BOOKING_WINDOW_LENGTH_LABELS[option]}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.durationRow}>
          <span>Permitir turnos para el mismo día</span>
          <input
            type="checkbox"
            checked={sameDay}
            onChange={(e) => setSameDay(e.target.checked)}
          />
        </label>
      </div>
      <p className={styles.durationsHint}>
        Los turnos de hoy se ofrecen con al menos 30 minutos de anticipación.
      </p>
      <Button onClick={save} busy={pending} className={styles.save}>
        {pending ? "Guardando…" : "Guardar ventana de reservas"}
      </Button>
    </Card>
  );
}
