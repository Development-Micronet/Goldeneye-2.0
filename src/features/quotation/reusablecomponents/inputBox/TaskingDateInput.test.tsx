import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { TaskingDateInput } from "./TaskingDateInput";

const open = () => {
  const onChange = vi.fn();
  render(<TaskingDateInput value="2027-01-05" onChange={onChange} />);
  return { box: screen.getByLabelText("Tasking date"), onChange };
};

it("saves a date from the calendar at once", () => {
  const { box, onChange } = open();
  fireEvent.change(box, { target: { value: "2027-02-10" } });
  expect(onChange).toHaveBeenCalledExactlyOnceWith("2027-02-10");
});

it("saves a typed date when the user leaves the box", () => {
  const { box, onChange } = open();
  fireEvent.keyDown(box, { key: "2" });
  fireEvent.change(box, { target: { value: "0002-01-05" } });
  fireEvent.change(box, { target: { value: "2028-01-05" } });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.blur(box);
  expect(onChange).toHaveBeenCalledExactlyOnceWith("2028-01-05");
});
