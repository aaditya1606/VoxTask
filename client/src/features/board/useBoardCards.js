import { useState } from "react";
import { BOARD_STORAGE_KEY, loadBoardCards } from "./boardModel.js";

export function useBoardCards() {
  const [initial] = useState(() => {
    try {
      return { cards: loadBoardCards(window.localStorage), protected: false };
    } catch {
      return { cards: [], protected: true };
    }
  });
  const [cards, setCards] = useState(initial.cards);
  const [writeFailed, setWriteFailed] = useState(false);

  function saveCard(card) {
    const nextCards = cards.some((current) => current.name === card.name)
      ? cards.map((current) => current.name === card.name ? card : current)
      : [...cards, card];
    setCards(nextCards);
    if (initial.protected) return;

    try {
      window.localStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(nextCards));
      setWriteFailed(false);
    } catch {
      setWriteFailed(true);
    }
  }

  const warning = initial.protected
    ? "VoxTask couldn't read the saved cards. Changes to cards will only last for this session."
    : writeFailed ? "VoxTask couldn't save your card changes in this browser." : "";

  return { cards, saveCard, warning };
}
