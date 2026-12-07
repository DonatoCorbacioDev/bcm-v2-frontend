import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PasswordFields } from "@/components/auth/PasswordFields";

describe("PasswordFields", () => {
  const defaultProps = {
    password: "",
    confirm: "",
    onPasswordChange: jest.fn(),
    onConfirmChange: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  it("renders password and confirm fields with default label", () => {
    render(<PasswordFields {...defaultProps} />);
    expect(screen.getByLabelText("Nuova password")).toBeInTheDocument();
    expect(screen.getByLabelText("Conferma password")).toBeInTheDocument();
  });

  it("marks both fields as a new password, so browsers suggest one instead of filling the old", () => {
    render(<PasswordFields {...defaultProps} />);
    expect(screen.getByLabelText("Nuova password")).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByLabelText("Conferma password")).toHaveAttribute("autocomplete", "new-password");
  });

  it("says up front which account words the password must not hold", () => {
    render(<PasswordFields {...defaultProps} />);
    expect(screen.getByText(/senza il tuo nome utente, il tuo nome, il nome dell'organizzazione/i)).toBeInTheDocument();
  });

  it("renders custom passwordLabel", () => {
    render(<PasswordFields {...defaultProps} passwordLabel="Password" />);
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });

  it("calls onPasswordChange when password input changes", async () => {
    render(<PasswordFields {...defaultProps} />);
    await userEvent.type(screen.getByLabelText("Nuova password"), "abc");
    expect(defaultProps.onPasswordChange).toHaveBeenCalled();
  });

  it("calls onConfirmChange when confirm input changes", async () => {
    render(<PasswordFields {...defaultProps} />);
    await userEvent.type(screen.getByLabelText("Conferma password"), "abc");
    expect(defaultProps.onConfirmChange).toHaveBeenCalled();
  });

  it("shows error message when error prop is provided", () => {
    render(<PasswordFields {...defaultProps} error="Passwords do not match." />);
    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
  });

  it("does not render error paragraph when error is undefined", () => {
    render(<PasswordFields {...defaultProps} />);
    expect(screen.queryByRole("paragraph")).not.toBeInTheDocument();
  });
});

describe('PasswordFields: the rules, ticked off while typing', () => {
  const renderWith = (password: string, confirm: string) =>
    render(<PasswordFields password={password} confirm={confirm} onPasswordChange={jest.fn()} onConfirmChange={jest.fn()} />);

  it('shows both rules as still to do on an empty form', () => {
    renderWith('', '');
    expect(screen.getByText(/almeno 8 caratteri/i)).toHaveTextContent(/da fare/);
    expect(screen.getByText(/le due password coincidono/i)).toHaveTextContent(/da fare/);
  });

  it('says plainly when the two passwords differ, and ticks the length', () => {
    renderWith('lunga-abbastanza', 'lunga-abbastanzX');
    expect(screen.getByText(/almeno 8 caratteri/i)).toHaveTextContent(/fatto/);
    expect(screen.getByText(/le due password non coincidono/i)).toBeInTheDocument();
  });

  it('ticks both when the password is long enough and confirmed', () => {
    renderWith('lunga-abbastanza', 'lunga-abbastanza');
    expect(screen.getByText(/le due password coincidono/i)).toHaveTextContent(/: fatto/);
  });
});
