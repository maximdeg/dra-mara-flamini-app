import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import TerminosYCondicionesPage from "./page";

describe("TerminosYCondicionesPage", () => {
  it("renders the title and representative section headings", () => {
    render(<TerminosYCondicionesPage />);

    expect(
      screen.getByRole("heading", { name: "Términos y Condiciones", level: 1 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Descripción del servicio" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Ley aplicable y jurisdicción" }),
    ).toBeInTheDocument();
  });

  it("asks Patients to cancel as early as possible, with no 24-hour notice", () => {
    const { container } = render(<TerminosYCondicionesPage />);

    expect(container.textContent).not.toMatch(/24 horas/);
    expect(container.textContent).toMatch(/lo antes posible/);
    expect(container.textContent).toMatch(/en cualquier momento antes del turno/);
    // The no-show clauses stay.
    expect(container.textContent).toMatch(/Ausencia sin aviso/);
  });
});
