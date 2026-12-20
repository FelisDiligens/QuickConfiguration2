import { StoreSynchronizer } from "@/utils/zustand";
import _ from "lodash";
import { vi } from "vitest";
import { create } from "zustand";

interface TestState {
  value: string;
}

function createSynchronizer(
  load: () => Promise<void>,
  save: () => () => Promise<void>,
) {
  const store = create<TestState>()(() => ({ value: "initial" }));
  const synchronizer = new StoreSynchronizer<TestState>(
    store,
    load,
    save,
    (state) => state.value,
    _.isEqual,
    undefined,
  );
  return { store, synchronizer };
}

describe("StoreSynchronizer", () => {
  describe("load()", () => {
    it("should mark the store as loaded after a successful load", async () => {
      const { synchronizer } = createSynchronizer(
        () => Promise.resolve(),
        () => () => Promise.resolve(),
      );

      expect(synchronizer.getLoadState().hasLoaded).toBe(false);

      await synchronizer.load();

      expect(synchronizer.getLoadState().hasLoaded).toBe(true);
      expect(synchronizer.getLoadState().isPending).toBe(false);
      expect(synchronizer.getLoadState().error).toBeNull();
    });
  });

  describe("invalidate()", () => {
    it("should mark a loaded store as no longer loaded", async () => {
      const { synchronizer } = createSynchronizer(
        () => Promise.resolve(),
        () => () => Promise.resolve(),
      );
      await synchronizer.load();

      synchronizer.invalidate();

      expect(synchronizer.getLoadState().hasLoaded).toBe(false);
      expect(synchronizer.getLoadState().isPending).toBe(false);
    });

    it("should clear a previous load error", async () => {
      const { synchronizer } = createSynchronizer(
        () => Promise.reject(new Error("load failed")),
        () => () => Promise.resolve(),
      );
      await synchronizer.load();
      expect(synchronizer.getLoadState().error).not.toBeNull();

      synchronizer.invalidate();

      expect(synchronizer.getLoadState().error).toBeNull();
    });

    it("should notify load state subscribers", async () => {
      const { synchronizer } = createSynchronizer(
        () => Promise.resolve(),
        () => () => Promise.resolve(),
      );
      await synchronizer.load();
      const subscriber = vi.fn();
      synchronizer.subscribeLoadState(subscriber);

      synchronizer.invalidate();

      expect(subscriber).toHaveBeenCalled();
    });

    it("should abort an in-flight load, so it can't mark the store as loaded", async () => {
      let resolveLoad: () => void = () => undefined;
      const pendingLoad = new Promise<void>((resolve) => {
        resolveLoad = resolve;
      });
      const { synchronizer } = createSynchronizer(
        () => pendingLoad,
        () => () => Promise.resolve(),
      );

      const loading = synchronizer.load();
      synchronizer.invalidate();
      resolveLoad();
      await loading;

      expect(synchronizer.getLoadState().hasLoaded).toBe(false);
      expect(synchronizer.getLoadState().isPending).toBe(false);
    });

    it("should suppress saves until the store is loaded again", async () => {
      const save = vi.fn(() => Promise.resolve());
      const { store, synchronizer } = createSynchronizer(
        () => Promise.resolve(),
        () => save,
      );
      await synchronizer.load();
      synchronizer.invalidate();

      store.setState({ value: "changed" });
      await synchronizer.flushSave();

      expect(save).not.toHaveBeenCalled();
    });
  });

  describe("save()", () => {
    it("should skip saving while the store is not loaded", async () => {
      const save = vi.fn(() => Promise.resolve());
      const { store, synchronizer } = createSynchronizer(
        () => Promise.resolve(),
        () => save,
      );

      store.setState({ value: "changed" });
      await synchronizer.flushSave();

      expect(save).not.toHaveBeenCalled();
    });

    it("should save after a load when the watched slice changes", async () => {
      const save = vi.fn(() => Promise.resolve());
      const { store, synchronizer } = createSynchronizer(
        () => Promise.resolve(),
        () => save,
      );
      await synchronizer.load();

      store.setState({ value: "changed" });
      await synchronizer.flushSave();

      expect(save).toHaveBeenCalledTimes(1);
    });
  });
});
