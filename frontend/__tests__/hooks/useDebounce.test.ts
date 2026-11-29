import { act, renderHook } from "@testing-library/react";
import { useDebounce } from "@/hooks/useDebounce";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("useDebounce", () => {
  it("returns the new value only after it stops changing for the delay", () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 300), {
      initialProps: { value: "a" },
    });

    rerender({ value: "ab" });
    act(() => jest.advanceTimersByTime(200));
    rerender({ value: "abc" });
    act(() => jest.advanceTimersByTime(200));
    expect(result.current).toBe("a"); // still typing: the timer restarted

    act(() => jest.advanceTimersByTime(100));
    expect(result.current).toBe("abc");
  });
});
