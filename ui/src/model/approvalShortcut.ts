interface ApprovalKeyPress {
  key: string;
  repeat: boolean;
  isComposing: boolean;
  defaultPrevented: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}

export function approvesByKey(press: ApprovalKeyPress, onPageItself: boolean): boolean {
  const modified = press.altKey || press.ctrlKey || press.metaKey || press.shiftKey;
  return (
    press.key === "Enter" &&
    onPageItself &&
    !modified &&
    !press.repeat &&
    !press.isComposing &&
    !press.defaultPrevented
  );
}
