import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { requestPatientAccessAction } from "./actions";
import { RequestAccessForm } from "./request-access-form";

vi.mock("./actions", () => ({ requestPatientAccessAction: vi.fn() }));

const actionMock = vi.mocked(requestPatientAccessAction);

function submit(phone: string, lastName: string) {
  fireEvent.change(screen.getByLabelText(/Teléfono/), {
    target: { value: phone },
  });
  fireEvent.change(screen.getByLabelText(/Apellido/), {
    target: { value: lastName },
  });
  fireEvent.click(screen.getByRole("button", { name: "Enviarme el enlace" }));
}

describe("RequestAccessForm", () => {
  it("asks for the phone and last name", () => {
    render(<RequestAccessForm />);

    expect(screen.getByLabelText(/Teléfono/)).toHaveAttribute("type", "tel");
    expect(screen.getByLabelText(/Apellido/)).toBeRequired();
  });

  it("sends both to the action and answers with the neutral message", async () => {
    actionMock.mockResolvedValue({ ok: true });
    render(<RequestAccessForm />);

    submit("342 15 111 2233", "Gómez");

    expect(
      await screen.findByText(/Si los datos coinciden con un turno/),
    ).toBeInTheDocument();
    const formData = actionMock.mock.calls[0][1];
    expect(formData.get("phone")).toBe("342 15 111 2233");
    expect(formData.get("lastName")).toBe("Gómez");
  });

  it("shows the action's error and keeps the form", async () => {
    actionMock.mockResolvedValue({ error: "Ingresá tu teléfono y tu apellido." });
    render(<RequestAccessForm />);

    submit("1", "x");

    expect(
      await screen.findByText("Ingresá tu teléfono y tu apellido."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Apellido/)).toBeInTheDocument();
  });
});
