import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { Appointment } from "@/lib/appointments/appointment";
import { ExpiredLink, MyAppointmentsList } from "./my-appointments-list";

function appointment(id: string, overrides: Partial<Appointment> = {}): Appointment {
  return {
    id,
    patientFirstName: "Lucía",
    patientLastName: "Gómez",
    patientPhone: "+5493421112233",
    patientEmail: null,
    visitType: "Consultation",
    consultType: "FollowUp",
    practiceType: null,
    coverage: { kind: "health-insurance", name: "OSDE" },
    deposit: null,
    date: "2026-12-10",
    time: "09:30",
    durationMinutes: 20,
    status: "scheduled",
    whatsappSent: true,
    whatsappSentAt: null,
    whatsappMessageId: null,
    emailSent: false,
    emailSentAt: null,
    emailMessageId: null,
    createdAt: "2026-12-01T12:00:00.000Z",
    ...overrides,
  };
}

function section(name: string) {
  return screen.getByRole("heading", { name }).parentElement!;
}

describe("MyAppointmentsList", () => {
  it("links each upcoming turno to its cita page, and lists past ones without links", () => {
    render(
      <MyAppointmentsList
        upcoming={[
          { appointment: appointment("next"), status: "scheduled" },
        ]}
        past={[
          {
            appointment: appointment("before", {
              date: "2026-11-03",
              time: "11:00",
              visitType: "Practice",
              consultType: null,
              practiceType: "Biopsy",
              patientFirstName: "Juan",
            }),
            status: "completed",
          },
        ]}
      />,
    );

    const upcoming = section("Próximos turnos");
    const link = within(upcoming).getByRole("link");
    expect(link).toHaveAttribute("href", "/cita/next");
    expect(link).toHaveTextContent("10/12/2026 · 09:30–09:50");
    expect(link).toHaveTextContent("Consulta · Seguimiento — Lucía");

    const past = section("Turnos anteriores");
    expect(within(past).queryByRole("link")).toBeNull();
    expect(past).toHaveTextContent("03/11/2026 · 11:00–11:20");
    expect(past).toHaveTextContent("Práctica · Biopsia — Juan");
  });

  it("says so when a section is empty", () => {
    render(<MyAppointmentsList upcoming={[]} past={[]} />);

    expect(screen.getByText("No tenés turnos próximos.")).toBeInTheDocument();
    expect(
      screen.getByText("Todavía no tenés turnos anteriores."),
    ).toBeInTheDocument();
  });
});

describe("ExpiredLink", () => {
  it("offers to ask for a new link", () => {
    render(<ExpiredLink />);

    expect(
      screen.getByRole("link", { name: "Pedir un enlace nuevo" }),
    ).toHaveAttribute("href", "/mis-turnos");
  });
});
