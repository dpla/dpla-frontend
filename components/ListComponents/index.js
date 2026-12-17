import React from "react";
import Link from "next/link";

import ListNameModal from "components/ListComponents/ListNameModal";

import * as dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";

dayjs.extend(relativeTime);

import { addCommasToNumber } from "lib";

import { MAX_LIST_ITEMS } from "constants/site";

import css from "./ListComponents.module.css";
import utils from "stylesheets/utils.module.css";

export function List({ uuid, name, itemCount, createdAt }) {
  return (
    <Link href={`/lists/${uuid}`} className={css.listItem}>
      <h2 className={css.listName}>{name}</h2>
      <span className={css.listCount}>
        {addCommasToNumber(itemCount)} {itemCount !== 1 ? "items " : "item "}
      </span>
      {createdAt && (
        <span className={css.listDate}>
          Created {dayjs(createdAt, "x").fromNow()}
        </span>
      )}
    </Link>
  );
}

export function Lists({ lists }) {
  return (
    <ul className={`${css.lists} ${utils.colXs12}`}>
      {lists.map((l) => (
        <li key={`l_${l.uuid}`}>
          <List
            uuid={l.uuid}
            name={l.name}
            createdAt={l.createdAt}
            itemCount={l.count}
          />
        </li>
      ))}
    </ul>
  );
}

export function ListEmpty() {
  return (
    <div className={`${css.empty}`}>
      <p>This list is empty.</p>
      <p>
        Add up to {addCommasToNumber(MAX_LIST_ITEMS)} items from our <Link href="/browse-by-topic">topics</Link>{" "}
        or <Link href="/search">search results</Link>:
      </p>
      <video
        className={css.listVideo}
        poster="/static/video/list-add_poster.png"
        title="video with no audio showing how to add items to a list"
        controls
      >
        <source src="/static/video/list-add.mp4" type="video/mp4" />
        <source src="/static/video/list-add.ogv" type="video/ogg" />
        <track kind="captions" src="/static/video/list-add.vtt" srclang="en" label="English" default />
        <p>
          Your browser doesn&apos;t support HTML5 video. Here is a{" "}
          <a href="/static/video/list-add.mp4">link to the video</a> instead.
        </p>
      </video>
    </div>
  );
}

export function ListNote() {
  return (
    <div className={`${css.note} ${utils.colXs12}`}>
      <p>
        <strong>Note:</strong> Your lists are stored locally in your browser.
        You won&apos;t see lists created in another browser here. If you want to save a list long-term, you may wish to use the &quot;download list&quot; feature to export your lists as CSV files.
      </p>
    </div>
  );
}

export function ListsEmpty() {
  const isUser = process.env.NEXT_PUBLIC_SITE_ENV === "user";
  return (
    <div className={`${css.empty} ${utils.colXs12}`}>
      <h2 className={css.contentTitle}>Create your lists</h2>
      <p>
        Create lists from{" "}
        {isUser && (
          <>
            our <Link href="/browse-by-topic">topics</Link> or{" "}
          </>
        )}
        <Link href="/search">search results</Link> (up to {addCommasToNumber(MAX_LIST_ITEMS)} items in each
        list):
      </p>
      <video
        className={css.listVideo}
        poster="/static/video/list-new_poster.png"
        title="video with no audio showing how to create a list and add items"
        controls
      >
        <source src="/static/video/list-new.mp4" type="video/mp4" />
        <source src="/static/video/list-new.ogv" type="video/ogg" />
        <track kind="captions" src="/static/video/list-new.vtt" srclang="en" label="English" default />
        <p>
          Your browser doesn&apos;t support HTML5 video. Here is a{" "}
          <a href="/static/video/list-new.mp4">link to the video</a> instead.
        </p>
      </video>
      <h2>Download your lists</h2>
      <p>
        Once you have created a list, you can visit{" "}
        <code className={css.code}>
          <Link href="/lists">Lists</Link>
        </code>{" "}
        to manage them. You can also download lists to use in your preferred
        spreadsheet program:
      </p>
      <video
        className={css.listVideo}
        poster="/static/video/list-download_poster.png"
        title="video with no audio showing how to download a list"
        controls
      >
        <source src="/static/video/list-download.mp4" type="video/mp4" />
        <source src="/static/video/list-download.ogv" type="video/ogg" />
        <track kind="captions" src="/static/video/list-download.vtt" srclang="en" label="English" default />
        <p>
          Your browser doesn&apos;t support HTML5 video. Here is a{" "}
          <a href="/static/video/list-download.mp4">link to the video</a>{" "}
          instead.
        </p>
      </video>
      <h2>Lists are private!</h2>
      <p>
        Lists you create <strong>exist only in the browser</strong> you use to
        create them. If you want to share a list, you can download it and share
        the file.
      </p>
    </div>
  );
}

export function ListLoading() {
  return (
    <div className={css.loading}>
      <h2 className={css.contentTitle}>Loading</h2>
      <p>Please wait…</p>
    </div>
  );
}

export function ListsUnavailable() {
  return (
    <div className={`${css.empty} ${utils.colXs12}`}>
      <h2 className={css.contentTitle}>Lists aren&apos;t available</h2>
      <p>
        We couldn&apos;t open lists in this browser&apos;s storage. Try
        reloading the page. If you&apos;re using a private or incognito window,
        try a regular one.
      </p>
    </div>
  );
}

export function ListsContent({ initialized, lists, onCreateList, storageUnavailable, createError }) {
  return (
    <div className={utils.container}>
      <div className={`${utils.row} ${css.wrapper}`}>
        {!initialized && <ListLoading />}
        {initialized && storageUnavailable && <ListsUnavailable />}
        {initialized && !storageUnavailable && (
          <>
            {lists.length > 0 && <ListNote />}
            {lists.length === 0 && <ListsEmpty />}
            <div className={`${utils.colXs12} ${css.listActions}`}>
              <ListNameModal
                className={css.createList}
                type="create"
                value=""
                onChange={onCreateList}
                name="Create new list"
              />
              <Link href="/lists/import" className={css.importLabel}>
                Import list from CSV
              </Link>
              {createError && (
                <p role="alert" className={css.importError}>
                  We couldn&apos;t create your list. Your browser storage may be full or unavailable.
                </p>
              )}
            </div>
            {lists.length > 0 && <Lists lists={lists} />}
          </>
        )}
      </div>
    </div>
  );
}

export function ListCheckbox({ list, shouldDisable, isChecked, onCheckList }) {
  return (
    <li>
      <label
        htmlFor={`ch_${list.uuid}`}
        className={`${css.checkboxLabel} ${shouldDisable ? css.disabled : ""}`}
      >
        <input
          type="checkbox"
          id={`ch_${list.uuid}`}
          value={list.uuid}
          checked={isChecked}
          onChange={onCheckList}
          disabled={!!shouldDisable}
          className={`${css.checkbox} ${shouldDisable ? css.disabled : ""}`}
        />
        <span>{list.name}</span>
        <span className={css.listCount}>
          {list.count < MAX_LIST_ITEMS ? list.count : "Max"}
          {list.count !== 1 ? " items" : " item"}
        </span>
      </label>
    </li>
  );
}
