import React, {useCallback, useEffect, useRef} from "react";

import Alert from "shared/Alert";
import ListNameModal from "components/ListComponents/ListNameModal";
import {ListCheckbox} from "components/ListComponents";

import {createUUID} from "lib";
import {getLocalForageLists, setItemInList, setLocalForageItem} from "lib/localForage";

import {MAX_LIST_ITEMS, MESSAGE_DELAY} from "constants/site";

import css from "../ListComponents.module.css";

function CheckableLists({itemId}) {

  const initialState = () => ({
    showMessage: "",
    checkedLists: [],
    lists: [],
    initialized: false,
    updatingLists: {},
  })
  const [state, setState] = React.useState(initialState());
  const isCreatingRef = useRef(false);
  const updatingListsRef = useRef(new Set());

  useEffect(() => {
    async function init() {
      try {
        const lists = await getLocalForageLists();
        lists.sort((a, b) => b.createdAt - a.createdAt);
        const checkedLists = [];
        lists.forEach((l) => {
          if (l.selectedHash[itemId]) checkedLists.push(l.uuid);
        });
        setState((prevState) => ({
          ...prevState,
          lists: lists,
          checkedLists: checkedLists,
          initialized: true,
        }));
      } catch (err) {
        console.error("[CheckableLists] init error", err);
        setState((prevState) => ({ ...prevState, lists: [], checkedLists: [], initialized: true }));
      }
    }
    init();
  }, [itemId])

  useEffect(() => {
    if (state.showMessage) {
      const timer = setTimeout(() => setState(prev => ({...prev, showMessage: ""})), MESSAGE_DELAY);
      return () => clearTimeout(timer);
    }
  }, [state.showMessage]);

  const onNewList = useCallback(async (listName) => {
    if (isCreatingRef.current) return;
    try {
      isCreatingRef.current = true;
      const uuid = createUUID();
      const createdAt = Date.now();
      const newList = {
        uuid: uuid,
        name: listName,
        selectedHash: {[itemId]: itemId},
        count: 1,
        createdAt,
        updatedAt: createdAt
      };
      await setLocalForageItem(uuid, newList);
      setState((prevState) => {
        const lists = [...prevState.lists, newList].sort((a, b) => b.createdAt - a.createdAt);
        return {
          ...prevState,
          showMessage: "List created and item added",
          checkedLists: [...prevState.checkedLists, uuid],
          lists,
        };
      });
    } catch (err) {
      console.error("[CheckableLists] create error", err);
      setState((prev) => ({ ...prev, showMessage: "Couldn’t create list" }));
    } finally {
      isCreatingRef.current = false;
    }
  }, [itemId]);

  const onCheckList = async (e) => {
    const { value: id, checked } = e.target;
    if (updatingListsRef.current.has(id)) return;
    updatingListsRef.current.add(id);
    setState((prev) => ({ ...prev, updatingLists: { ...prev.updatingLists, [id]: true } }));
    try {
      const updatedList = await setItemInList(id, itemId, checked);
      setState((prev) => {
        const otherChecked = prev.checkedLists.filter((uuid) => uuid !== id);
        const lists = prev.lists.filter((l) => l.uuid !== id);
        lists.push(updatedList);
        lists.sort((a, b) => b.createdAt - a.createdAt);
        return {
          ...prev,
          checkedLists: checked ? [...otherChecked, id] : otherChecked,
          lists,
          showMessage: checked ? "Item added" : "Item removed",
        };
      });
    } catch (err) {
      console.error("[CheckableLists] update error", err);
      setState((prev) => ({
        ...prev,
        showMessage: checked ? "Couldn’t add item" : "Couldn’t remove item",
      }));
    } finally {
      updatingListsRef.current.delete(id);
      setState((prev) => {
        const updatingLists = { ...prev.updatingLists };
        delete updatingLists[id];
        return { ...prev, updatingLists };
      });
    }
  };

  const listOfLists =
    state.lists.length === 0 ? <></> : (
      <ul className={css.listOfLists}>
        {state.lists.map((l) => {
          const isChecked = state.checkedLists.indexOf(l.uuid) !== -1;
          const shouldDisable = (l.count >= MAX_LIST_ITEMS && !isChecked) || !!state.updatingLists[l.uuid];
          return (
            <ListCheckbox
              key={`l_${l.uuid}`}
              list={l}
              shouldDisable={shouldDisable}
              isChecked={isChecked}
              onCheckList={onCheckList}
            />
          );
        })}
      </ul>
    );
  return (
    <div className="itemLists">
      <Alert showMessage={state.showMessage}/>
      <ListNameModal
        className={css.newListModal}
        type="create"
        value=""
        onChange={onNewList}
        name="Add to a new list"
      />
      {listOfLists}
    </div>
  );
}

export default CheckableLists;

