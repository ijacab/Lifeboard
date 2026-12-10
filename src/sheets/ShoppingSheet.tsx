import { useState, type FormEvent } from "react";
import { newId, useAdmin, useAppState, useDispatch } from "../data/store";
import type { Aisle, ShopItem } from "../data/types";
import { AISLES, aisleFor, splitItems } from "../data/aisles";
import { PencilIcon, PlusIcon, TrashIcon } from "./icons";
import { useToast } from "../Toast";
import { SpecialsFound, WatchList, type SpecialsView } from "./Specials";

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function ItemRow({ item }: { item: ShopItem }) {
  const dispatch = useDispatch();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.name);
  const [qty, setQty] = useState(item.qty ?? "");
  const [aisle, setAisle] = useState<Aisle>(item.aisle);

  if (editing) {
    const save = (e: FormEvent) => {
      e.preventDefault();
      dispatch({ type: "shop/edit", id: item.id, name, qty: qty.trim() || null, aisle });
      setEditing(false);
    };
    return (
      <li className="task editing">
        <form onSubmit={save} className="row-form shop-edit">
          <input aria-label="Item" value={name} onChange={(e) => setName(e.target.value)} autoFocus onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setEditing(false))} />
          <input aria-label="How many" className="shop-qty-input" placeholder="How many" value={qty} onChange={(e) => setQty(e.target.value)} />
          <div className="row-form-foot">
            <label className="shop-aisle">
              <span className="sr-only">Aisle</span>
              <select value={aisle} onChange={(e) => setAisle(e.target.value as Aisle)}>
                {AISLES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <span className="push" />
            <button type="button" className="btn small ghost" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button type="submit" className="btn small" disabled={!name.trim()}>
              Save
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className={`task${item.got ? " done" : ""}`}>
      <label>
        <input type="checkbox" className="tick" checked={item.got} onChange={() => dispatch({ type: "shop/toggle", id: item.id })} />
        <span className="task-text shop-text">
          <span className="task-title">{item.name}</span>
          {item.qty && <span className="shop-qty">{/^\d+$/.test(item.qty) ? `×${item.qty}` : item.qty}</span>}
        </span>
      </label>
      <button
        type="button"
        className="icon-btn small"
        aria-label={`Edit “${item.name}”`}
        onClick={() => {
          setName(item.name);
          setQty(item.qty ?? "");
          setAisle(item.aisle);
          setEditing(true);
        }}
      >
        <PencilIcon />
      </button>
      <button
        type="button"
        className="icon-btn small"
        aria-label={`Remove “${item.name}”`}
        onClick={() => {
          dispatch({ type: "shop/delete", id: item.id });
          toast({ text: `Took “${item.name}” off the list`, undo: () => dispatch({ type: "shop/restore", item }) });
        }}
      >
        <TrashIcon />
      </button>
    </li>
  );
}

/**
 * Kitchen → Shopping: anything watched for that's on special, a quick-add line, the things you
 * usually buy, the list by aisle, the trolley, and what's being watched for.
 */
export function ShoppingSheet({ specials }: { specials: SpecialsView }) {
  // Coles specials are the admin's alone
  const admin = useAdmin();
  const { shopping, shopHistory } = useAppState();
  const dispatch = useDispatch();
  const toast = useToast();
  const [text, setText] = useState("");

  const add = (name: string, qty?: string) => dispatch({ type: "shop/add", id: newId(), name, qty, aisle: aisleFor(name), now: Date.now() });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const items = splitItems(text);
    if (!items.length) return;
    for (const i of items) add(i.name, i.qty);
    setText("");
  };

  const toGet = shopping.filter((i) => !i.got);
  const got = shopping.filter((i) => i.got);
  // the usuals: bought most often, then most recently, and not already on the list
  const usuals = [...shopHistory]
    .filter((h) => !toGet.some((i) => sameName(i.name, h.name)))
    .sort((a, b) => b.count - a.count || b.last - a.last)
    .slice(0, 8);

  const clear = () => {
    const before = { shopping, shopHistory };
    dispatch({ type: "shop/clearGot", now: Date.now() });
    toast({ text: `Put away ${got.length} ${got.length === 1 ? "thing" : "things"}`, undo: () => dispatch({ type: "shop/unclear", ...before }) });
  };

  return (
    <>
      {admin && <SpecialsFound view={specials} />}
      <form className="add-form composer" onSubmit={submit}>
        <div className="composer-line">
          <label className="sr-only" htmlFor="new-item">
            Add to the list
          </label>
          <input id="new-item" placeholder="Milk, 2 avocados, bread…" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" enterKeyHint="done" />
          <button type="submit" className="btn add" disabled={!text.trim()}>
            <PlusIcon />
            Add
          </button>
        </div>
        {usuals.length > 0 && (
          <div className="usuals" role="group" aria-label="Usuals">
            <span className="usuals-label">Usuals</span>
            {usuals.map((u) => (
              <button key={u.name} type="button" className="due-chip" onClick={() => add(u.name)}>
                <PlusIcon />
                {u.name}
              </button>
            ))}
          </div>
        )}
      </form>

      {toGet.length === 0 && <p className="empty">{got.length ? "Everything’s in the trolley." : "Nothing on the list. Add what’s running low."}</p>}
      {AISLES.map(({ id, label }) => {
        const items = toGet.filter((i) => i.aisle === id).sort((a, b) => a.addedAt - b.addedAt);
        if (!items.length) return null;
        return (
          <section className="group" key={id}>
            <h3>
              {label} <span className="count">{items.length}</span>
            </h3>
            <ul className="tasks">
              {items.map((i) => (
                <ItemRow key={i.id} item={i} />
              ))}
            </ul>
          </section>
        );
      })}
      {got.length > 0 && (
        <section className="group">
          <h3>
            In the trolley <span className="count">{got.length}</span>
            <button type="button" className="btn small ghost push" onClick={clear}>
              Clear trolley
            </button>
          </h3>
          <ul className="tasks">
            {got.map((i) => (
              <ItemRow key={i.id} item={i} />
            ))}
          </ul>
        </section>
      )}
      {admin && <WatchList view={specials} />}
    </>
  );
}
