# Liver Life landing page

Marketing page for **Liver Life** by Naya Jeevan Ayurved.

## Prices

| Pack | Price |
| --- | --- |
| Single bottle | ₹649 |
| Combo (2 bottles) | ₹1,099 |

## Run locally

```sh
npm run dev
```

Opens at [http://127.0.0.1:5510/](http://127.0.0.1:5510/).

## Checkout

Add to cart opens a checkout drawer:

1. Cart
2. Name + address form
3. Full online payment
4. Order confirmation

Until you set `RAZORPAY_KEY_ID` in `assets/js/main.js`, Pay runs in **demo mode** and still completes the order UI. With a Razorpay key, the real checkout modal opens.

## Deploy

Static site — publish the project root on Netlify (no build command). Publish directory: `.`

## Before go-live

1. Set `RAZORPAY_KEY_ID` in `assets/js/main.js`.
2. Confirm botanical names against your printed label if the printer used alternate Latin spellings.
3. Point `STORE_EMAIL` at your real support inbox.
