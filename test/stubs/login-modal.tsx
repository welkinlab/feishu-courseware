export function LoginModal({
  open,
  next,
  returnTo,
}: {
  open: boolean;
  next: string;
  returnTo: string;
}) {
  return (
    <div data-testid="login-modal">
      {`${String(open)}:${next}:${returnTo}`}
    </div>
  );
}
