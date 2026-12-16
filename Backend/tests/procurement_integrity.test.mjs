import test from "node:test";
import assert from "node:assert/strict";
import { resolveGrnItems } from "../src/controllers/procurementController.js";

const poItems = [
  {
    _id: "po-item-1",
    partId: "part-1",
    partName: "Oil Filter",
    quantity: 5,
    receivedQuantity: 2,
    unitPurchasePrice: 300,
  },
];

test("GRN lines use Purchase Order item data and remaining quantities", () => {
  assert.deepEqual(
    resolveGrnItems(
      [
        {
          partId: "part-1",
          partName: "Changed client name",
          orderedQuantity: 5,
          receivedQuantity: 3,
          unitPurchasePrice: 325,
        },
      ],
      poItems
    ),
    [
      {
        purchaseOrderIndex: 0,
        item: {
          partId: "part-1",
          partName: "Oil Filter",
          orderedQuantity: 5,
          receivedQuantity: 3,
          unitPurchasePrice: 325,
        },
      },
    ]
  );
});

test("GRN rejects unrelated, duplicate, or over-received Purchase Order lines", () => {
  const grnItem = {
    partId: "part-1",
    partName: "Oil Filter",
    orderedQuantity: 5,
    receivedQuantity: 1,
    unitPurchasePrice: 300,
  };

  assert.throws(
    () => resolveGrnItems([{ ...grnItem, partId: "other-part" }], poItems),
    (error) => error.status === 400
  );
  assert.throws(
    () => resolveGrnItems([grnItem, grnItem], poItems),
    (error) => error.status === 400
  );
  assert.throws(
    () => resolveGrnItems([{ ...grnItem, receivedQuantity: 4 }], poItems),
    (error) => error.status === 400
  );
});
