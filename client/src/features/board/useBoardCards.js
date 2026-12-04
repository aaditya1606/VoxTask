import { useState } from "react";
import { BOARD_STORAGE_KEY, loadBoardCards } from "./boardModel.js";

export function useBoardCards(storage) {
  const [initial] = useState(() => {
    try {
      return { cards: loadBoardCards(storage ?? window.localStorage), protected: false };
    } catch {
      return { cards: [], protected: true };
    }
  });
  const [cards, setCards] = useState(initial.cards);
  const [writeFailed, setWriteFailed] = useState(false);

  function persistCards(nextCards) {
    if (initial.protected) return false;
    try {
      (storage ?? window.localStorage).setItem(BOARD_STORAGE_KEY, JSON.stringify(nextCards));
      setWriteFailed(false);
      return true;
    } catch {
      setWriteFailed(true);
      return false;
    }
  }

  function saveCard(card) {
    const nextCards = cards.some((current) => current.name === card.name)
      ? cards.map((current) => current.name === card.name ? card : current)
      : [...cards, card];
    setCards(nextCards);
    persistCards(nextCards);
  }

  function saveCardList(nextCards) {
    if (!persistCards(nextCards)) return false;
    setCards(nextCards);
    return true;
  }

  function removeCard(name) {
    return saveCardList(cards.filter((card) => card.name !== name));
  }

  const warning = initial.protected
    ? "VoxTask couldn't read the saved cards. Changes to cards will only last for this session."
    : writeFailed ? "VoxTask couldn't save your card changes in this browser." : "";

  return { cards, saveCard, saveCardList, removeCard, warning };
}
