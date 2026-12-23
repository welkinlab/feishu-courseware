import { LoginModal } from "./login-modal";

export function LoginModalLazy(props: {
  open: boolean;
  next: string;
  returnTo: string;
  siteName?: string;
}) {
  return <LoginModal {...props} />;
}
