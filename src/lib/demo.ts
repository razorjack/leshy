/** The main window: a failed payment, as it might be copied out of a log viewer. */
export const PAYMENT_FAILURE = `2026-12-16 09:14:02 ERROR payment failed for Maya Bennett
request_id=7f3a91c2 order_id=48291 status=402
{
  "customer": {
    "id": 1873,
    "full_name": "Maya Bennett",
    "email": "maya.bennett@gmail.com",
    "phone": "+1 415 555 0142"
  },
  "shipping": "142 Cedar Lane, Portland, OR 97205",
  "card": "4242 4242 4242 4242",
  "client_ip": "81.2.69.142",
  "note": "Maya Bennett asked for a call back"
}
retrying in 30s, attempt 3 of 5
  postgres://orders:tr0ub4dor@10.0.4.17/shop
  app/jobs/charge_job.rb:42:in 'perform'
  app/models/order.rb:118:in 'charge'`;
