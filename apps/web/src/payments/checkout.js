let loading;

export function loadCheckout() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    function fail() {
      script.remove();
      reject(new Error('Could not load Razorpay Checkout. Please try again.'));
    }
    script.onload = () => window.Razorpay ? resolve(window.Razorpay) : fail();
    script.onerror = fail;
    document.head.append(script);
  }).catch(error => {
    loading = undefined;
    throw error;
  });
  return loading;
}
