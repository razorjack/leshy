export const example = JSON.stringify(
  {
    event: "order.created",
    order_id: 48291,
    customer: {
      full_name: "Maya Bennett",
      email: "maya.bennett@example.com",
      phone: "+1 415 555 0142",
    },
    shipping: {
      street: "142 Cedar Lane",
      city: "Portland",
      zip: "97205",
    },
    request: {
      ip: "10.24.8.16",
      username: "maya_b",
    },
    status: "confirmed",
  },
  null,
  2,
);
