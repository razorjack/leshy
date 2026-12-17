/**
 * The text Leshy scrubs for the website. Every person, address and credential is made up; the
 * phone number is from a range reserved for fiction and the card number is a published test number.
 */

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

/** Contains a codename that Leshy does not recognise. */
export const CODENAME = "hydra";
export const CODENAME_LOG = `09:31:07 deploy started by Omar Haddad
09:31:08 target=hydra version=4.2.0
09:31:44 migrating hydra billing tables
09:32:10 ERROR hydra health check failed
09:32:10 paging omar.haddad@gmail.com
09:32:15 rolled back, status=failed`;

/** Read back from the app as text, for the parts of the page that are not screenshots. */
export const EXAMPLES = {
  passage: `09:14:02 signed in: Maya Bennett
email=maya.bennett@gmail.com
phone=+1 415 555 0142
ship_to="142 Cedar Lane, Portland, OR 97205"
client_ip=81.2.69.142
password=tr0ub4dor
order_id=48291 status=402
note="Maya Bennett wants a refund"`,

  json: `{"event":"order.updated","order_id":48291,
 "customer":{"id":1873,"full_name":"Maya Bennett",
   "email":"maya.bennett@gmail.com"},
 "shipping":"142 Cedar Lane, Portland, OR 97205",
 "history":[
   {"at":"2026-12-16T09:14:02Z","by":"Maya Bennett"},
   {"at":"2026-12-16T09:20:40Z","by":"system"},
   {"at":"2026-12-16T10:02:11Z","by":"Maya Bennett"},
   {"at":"2026-12-16T10:0`,

  ruby: `#<User id: 1873,
  full_name: "Maya Bennett",
  email: "maya.bennett@gmail.com",
  created_at: "2024-01-02 10:00:00 +0100">

{ :user_id => 1873, "phone" => "+1 415 555 0142",
  :last_ip => "81.2.69.142", :locale => "en" }`,

  log: `2026-12-16T09:14:02Z level=info user_id=1873 ip=81.2.69.142
2026-12-16T09:14:03Z level=warn msg="card declined for Maya Bennett"
2026-12-16T09:14:03Z level=info api_key=9f8a7b6c5d4e3f2a1b
2026-12-16T09:14:05Z level=error host=db-7.internal
  could not deliver receipt to maya.bennett@gmail.com
2026-12-16T09:14:06Z level=info status=402 took=184ms`,

  chat: `[09:20] Maya Bennett: I was charged twice for one order
[09:21] Agent: Sorry about that. Which number can I call?
[09:22] Maya Bennett: +1 415 555 0142, after five
[09:23] Agent: I asked Carol Johnson at Northwind Freight
        to hold the parcel for Maya Bennett
[09:25] Agent: Refund issued for order 48291`,

  sql: `INSERT INTO users (id, full_name, email, plan) VALUES
  (1873, 'Maya Bennett', 'maya.bennett@gmail.com', 'pro'),
  (1874, 'Omar Haddad', 'omar.haddad@gmail.com', 'free'),
  (1875, 'Carol Johnson', 'carol.johnson@outlook.com', 'pro');`,

  checksum: `paid with 4242 4242 4242 4242`,
  field: `"surname": "Okonkwo"`,
  model: `handed over to Carol Johnson`,
};

export type ExampleName = keyof typeof EXAMPLES;
