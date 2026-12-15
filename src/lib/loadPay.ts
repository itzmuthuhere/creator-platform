type WindowPay = Window & {
  Cashfree?: (options: { mode: string }) => {
    checkout: (options: {
      paymentSessionId: string;
      redirectTarget: string;
    }) => Promise<{ error?: unknown }>;
  };
};
export async function loadPay() {
  if (!(window as WindowPay).Cashfree)
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
      script.onload = () => resolve();
      script.onerror = () =>
        reject(
          Error(
            "Could not load checkout. Try opening this page in your browser.",
          ),
        );
      document.head.appendChild(script);
    });
  return (window as WindowPay).Cashfree!;
}
