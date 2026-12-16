import test, { after } from "node:test";
import assert from "node:assert/strict";
import Equipment from "../src/models/Equipment.js";
import { updateEquipment } from "../src/controllers/equipmentController.js";

const originalFindOne = Equipment.findOne;

after(() => {
  Equipment.findOne = originalFindOne;
});

test("Category-scoped managers cannot change equipment into another category", async () => {
  const equipment = {
    _id: "equipment-1",
    category: "AC",
    save: async () => equipment,
  };
  Equipment.findOne = async () => equipment;

  let nextError;
  await updateEquipment(
    {
      params: { id: "equipment-1" },
      body: { category: "Generator" },
      user: { _id: "manager-1", role: "ac_manager" },
    },
    {},
    (error) => {
      nextError = error;
    }
  );

  assert.equal(nextError?.status, 403);
  assert.equal(equipment.category, "AC");
});
