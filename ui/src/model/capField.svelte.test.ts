import { describe, expect, it } from "vitest";
import { CapField } from "./capField.svelte";

function fieldOver(amount: number, lands = true) {
  const cap = { amount, max: 1000 };
  const writes: number[] = [];
  const field = new CapField(
    "fr",
    () => cap,
    async (next) => {
      writes.push(next);
      if (lands) {
        cap.amount = next;
      }
      return lands;
    },
  );
  return { field, writes };
}

describe("CapField", () => {
  it.each([0.125, 0.001, 1.005, 12.5, 0])(
    "writes nothing when %d is left untouched",
    async (amount) => {
      const { field, writes } = fieldOver(amount);
      await field.commit();
      expect(writes).toEqual([]);
    },
  );

  it.each([
    [0.125, "0.125"],
    [0.001, "0.001"],
    [12.5, "12.50"],
    [0, ""],
  ])("shows the stored cap %d with the decimal mark of the amounts beside it", (amount, shown) => {
    expect(fieldOver(amount).field.text).toBe(shown);
  });

  it("writes nothing when the typed text is put back", async () => {
    const { field, writes } = fieldOver(0.125);
    const shown = field.text;
    field.text = "3";
    field.text = shown;
    await field.commit();
    expect(writes).toEqual([]);
  });

  it.each([
    ["0,1234", 0.1234],
    ["7.005", 7.005],
    ["", 0],
  ])("writes %o exactly as typed", async (typed, amount) => {
    const { field, writes } = fieldOver(5);
    field.text = typed;
    await field.commit();
    expect(writes).toEqual([amount]);
    expect(field.refused).toBe(false);
  });

  it.each(["abc", "-1", "0x10", "1001"])("refuses %o and keeps it in the field", async (typed) => {
    const { field, writes } = fieldOver(5);
    field.text = typed;
    await field.commit();
    expect(writes).toEqual([]);
    expect(field.refused).toBe(true);
    expect(field.text).toBe(typed);
  });

  it("drops the refusal once the amount is readable", () => {
    const { field } = fieldOver(5);
    field.text = "abc";
    field.text = "6";
    expect(field.refused).toBe(false);
  });

  it("keeps the typed amount when the write does not land", async () => {
    const { field } = fieldOver(5, false);
    field.text = "6";
    await field.commit();
    expect(field.text).toBe("6");
  });
});
