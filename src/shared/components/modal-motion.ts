// Keep the native dialog modal until its exit animation has finished.
export function finishDialogClose(
  dialog: HTMLDialogElement,
  onClose: () => void,
) {
  let cancelled = false;
  void Promise.allSettled(
    dialog.getAnimations().map((animation) => animation.finished),
  ).then(() => {
    if (cancelled) return;
    dialog.close();
    onClose();
  });
  return () => {
    cancelled = true;
  };
}
