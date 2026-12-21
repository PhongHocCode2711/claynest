# ClayNest · Vietnamese ceramics storefront

A mobile-friendly shop for a fictional ceramic studio. Browse nine pieces, compare glazes and prices, and try the complete ordering flow in Vietnamese.

[Open the shop](https://phonghoccode2711.github.io/claynest/) · [Mobile preview](mobile.webp) · [Catalog and pricing logic](catalog.js) · [Tests](tests/catalog.test.js)

![ClayNest homepage with a sunlit collection of Vietnamese pottery](preview.webp)

## Try an order

1. Search for `binh nang` to find **Bình Nắng** without entering Vietnamese diacritics. Tap the heart to save it.
2. Add two **Bình Nắng** vases. Standard shipping becomes free at 750,000 VND.
3. Try express delivery or store pickup. The order total updates as you switch.
4. Use fictional contact details and confirm the demo order. Reload the page, then open **Đơn hàng** to find the receipt.

## How it works

- [catalog.js](catalog.js) defines the catalog, text normalization, stock caps and delivery rules. All prices are integer VND. The cart and checkout call the same pricing function.
- [store.js](store.js) connects the catalog to the DOM and manages native dialogs, filters, favorites and checkout. The cart is checked against the catalog when restored.
- Local storage retains saved products, quantities and up to 20 demo orders. Contact fields stay out of the saved order. Clearing site data removes the history.
- Tabs in the same browser profile share the cart, favorites and order history. If the cart changes during checkout, the store shows the updated cart for review. Browsers with Web Locks also serialize simultaneous edits and confirmations.

This is a front-end demo with a fixed catalog. It has no payment gateway, inventory server or real order fulfillment.

## Run locally

From this directory, serve the files over HTTP with Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000). The browser loads native JavaScript modules, local fonts and WebP images directly. There is no build step.

Run the tests with Node.js 20 or later.

```sh
node --test
```

The suite covers accent-insensitive search, combined filters, invalid stored quantities, the free shipping boundary and delivery pricing.

To check tab synchronization, open the shop twice in the same browser profile. Add a **Cốc Rêu** in the first tab, then save a **Bình Nắng** in the second. Both tabs should show one item in the cart and the saved vase. Start checkout in the first tab and change the cart in the second. The first tab should return to the updated cart before you can confirm the order.

## Assets

Product and banner images are AI-generated illustrations of the fictional catalog. The bundled typefaces are [Lora](assets/fonts/lora-LICENSE.txt) and [Manrope](assets/fonts/manrope-LICENSE.txt), both distributed under the SIL Open Font License.
