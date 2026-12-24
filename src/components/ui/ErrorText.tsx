export const ErrorText = ({ children }: { children?: string }) =>
  children ? (
    <p role="alert" className="pink">
      {children}
    </p>
  ) : null;
