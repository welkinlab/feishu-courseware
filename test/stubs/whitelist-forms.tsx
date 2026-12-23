export function AddPhoneForm() {
  return <div data-testid="add-phone-form" />;
}

export function TogglePhoneForm({
  id,
  disabled,
}: {
  id: string;
  disabled: boolean;
}) {
  return <div data-testid={`toggle-${id}`}>{String(disabled)}</div>;
}
