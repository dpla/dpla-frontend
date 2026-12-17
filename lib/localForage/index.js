import localforage from "localforage";

const indexedDBStore = localforage.createInstance({
  driver: localforage.INDEXEDDB,
});
const localStorageStore = localforage.createInstance({
  driver: localforage.LOCALSTORAGE,
});

const lastChanged = (list) => list.updatedAt ?? list.createdAt;

// Moves lists saved during an earlier fallback into IndexedDB
const moveFallbackLists = async () => {
  for (const key of await localStorageStore.keys()) {
    const list = await localStorageStore.getItem(key);
    if (!list) continue;
    // Keep latest list
    const existing = await indexedDBStore.getItem(key);
    if (!existing || lastChanged(list) > lastChanged(existing)) {
      await indexedDBStore.setItem(key, list);
    }
    await localStorageStore.removeItem(key);
  }
};

const chooseStore = async () => {
  try {
    await indexedDBStore.ready();
  } catch {
    return localStorageStore;
  }
  try {
    await moveFallbackLists();
  } catch (err) {
    console.error("Error moving lists to IndexedDB", err);
  }
  return indexedDBStore;
};

let storePromise;

const getStore = () => {
  storePromise ??= chooseStore();
  return storePromise;
};

const getLocalForageLists = async () => {
  const store = await getStore();
  let lists = [];
  await store.iterate((value, key) => {
    if (value.name) {
      const selectedHash = value.selectedHash ?? {};
      lists.push({
        uuid: key,
        name: value.name,
        count: Object.keys(selectedHash).length,
        selectedHash,
        createdAt: value.createdAt,
        updatedAt: value.updatedAt,
      });
    }
  });
  return lists;
};

const removeLocalForageItem = async (key) => {
  try {
    const store = await getStore();
    await store.removeItem(key);
  } catch (err) {
    console.error("localforage.removeLocalForageItem error", err);
  }
};

const setLocalForageItem = async (key, value) => {
  const store = await getStore();
  return await store.setItem(key, value);
};

const getLocalForageItem = async (key) => {
  const store = await getStore();
  return await store.getItem(key);
};

// Starts from existing stored list
const updateLocalForageList = async (key, getChanges) => {
  const list = await getLocalForageItem(key);
  if (!list) throw new Error(`List ${key} not found`);
  return await setLocalForageItem(key, {
    ...list,
    ...getChanges(list),
    updatedAt: Date.now(),
  });
};

const renameList = (key, name) => updateLocalForageList(key, () => ({ name }));

const setItemInList = (key, itemId, inList) =>
  updateLocalForageList(key, (list) => {
    const selectedHash = { ...list.selectedHash };
    if (inList) {
      selectedHash[itemId] = itemId;
    } else {
      delete selectedHash[itemId];
    }
    return { selectedHash, count: Object.keys(selectedHash).length };
  });

export {
  getLocalForageLists,
  setLocalForageItem,
  renameList,
  setItemInList,
  getLocalForageItem,
  removeLocalForageItem,
};
