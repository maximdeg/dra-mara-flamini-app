import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { Appointment } from "@/lib/appointments/appointment";
import type { AppointmentView } from "@/lib/appointments/appointment-listing";
import { ToastProvider } from "@/components/ui/toast";
import { cancelAppointmentAsProfessional } from "./actions";
import { AppointmentsTable } from "./appointments-table";
import { CancelAppointmentButton } from "./cancel-appointment-button";

vi.mock("./actions", () => ({ cancelAppointmentAsProfessional: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const cancelMock = vi.mocked(cancelAppointmentAsProfessional);

function appointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: "a1",
    patientFirstName: "Ana",
    patientLastName: "García",
    patientPhone: "+5493415551234",
    patientEmail: "ana@example.com",
    visitType: "Consultation",
    consultType: "FirstVisit",
    practiceType: null,
    coverage: { kind: "self-pay", variant: "Particular" },
    deposit: { amount: 20000, acknowledged: true },
    date: "2026-06-22",
    time: "09:20",
    status: "scheduled",
    whatsappSent: true,
    whatsappSentAt: "2026-06-20T12:00:00.000Z",
    whatsappMessageId: "msg-1",
    emailSent: false,
    emailSentAt: null,
    emailMessageId: null,
    createdAt: "2026-06-20T11:59:00.000Z",
    ...overrides,
  };
}

const VIEWS: AppointmentView[] = [
  { appointment: appointment(), status: "scheduled" },
  {
    appointment: appointment({ id: "a2", status: "cancelled" }),
    status: "cancelled",
  },
];

function withoutClasses(html: string): string {
  return html.replace(/\sclass="[^"]*"/g, "");
}

describe("AppointmentsTable", () => {
  it("matches the table structure", () => {
    const { container } = render(
      <ToastProvider>
        <AppointmentsTable views={VIEWS} />
      </ToastProvider>,
    );
    expect(withoutClasses(container.innerHTML)).toMatchSnapshot();
  });

  it("shows each Appointment's span from its own duration (legacy ones last 20 minutes)", () => {
    render(
      <ToastProvider>
        <AppointmentsTable
          views={[
            {
              appointment: appointment({ time: "09:20", durationMinutes: 40 }),
              status: "scheduled",
            },
            {
              appointment: appointment({ id: "a2", time: "11:00" }),
              status: "scheduled",
            },
          ]}
        />
      </ToastProvider>,
    );

    expect(screen.getByText("09:20–10:00")).toBeInTheDocument();
    expect(screen.getByText("11:00–11:20")).toBeInTheDocument();
  });

  it("marks a Patient who declined WhatsApp, and leaves the others unmarked", () => {
    render(
      <ToastProvider>
        <AppointmentsTable
          views={[
            { appointment: appointment(), status: "scheduled" },
            {
              appointment: appointment({
                id: "a3",
                patientFirstName: "Bruno",
                whatsappConsentAt: null,
              }),
              status: "scheduled",
            },
          ]}
        />
      </ToastProvider>,
    );

    // Only the Patient who opted out carries the marker.
    expect(screen.getAllByText("sin WhatsApp")).toHaveLength(1);
  });

  it("marks an Appointment whose Reminder was sent, with the send time in Argentina", () => {
    render(
      <ToastProvider>
        <AppointmentsTable
          views={[
            { appointment: appointment(), status: "scheduled" },
            {
              appointment: appointment({
                id: "a4",
                patientFirstName: "Carla",
                reminderSentAt: "2026-06-21T11:00:00.000Z",
              }),
              status: "scheduled",
            },
          ]}
        />
      </ToastProvider>,
    );

    const markers = screen.getAllByText("recordatorio enviado");
    expect(markers).toHaveLength(1);
    expect(markers[0].getAttribute("title")).toBe(
      "Recordatorio de WhatsApp enviado el 21/06/2026 a las 08:00",
    );
  });

  it("shows the Patient's phone and email under the name, with a dash for a missing one", () => {
    render(
      <ToastProvider>
        <AppointmentsTable
          views={[
            { appointment: appointment(), status: "scheduled" },
            {
              appointment: appointment({
                id: "a5",
                patientPhone: "",
                patientEmail: null,
              }),
              status: "scheduled",
            },
          ]}
        />
      </ToastProvider>,
    );

    expect(screen.getByText("+5493415551234")).toBeInTheDocument();
    expect(screen.getByText("ana@example.com")).toBeInTheDocument();
    // The second row has neither: one dash each for phone and email.
    expect(screen.getAllByText("—")).toHaveLength(2);
  });

  it("offers a cancel action only for a scheduled row", () => {
    render(
      <ToastProvider>
        <AppointmentsTable views={VIEWS} />
      </ToastProvider>,
    );
    // One scheduled row → exactly one Cancelar button.
    expect(screen.getAllByRole("button", { name: "Cancelar" })).toHaveLength(1);
  });
});

describe("CancelAppointmentButton", () => {
  it("confirms in a dialog, calls the action, and reports success", async () => {
    cancelMock.mockResolvedValue(undefined);
    render(
      <ToastProvider>
        <CancelAppointmentButton appointmentId="a1" patientName="Ana García" />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(
      screen.getByRole("dialog", { name: "¿Cancelar el turno?" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Sí, cancelar" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Turno cancelado. Se notificó al paciente.",
    );
    expect(cancelMock).toHaveBeenCalledWith("a1");
  });
});
