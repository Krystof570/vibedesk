"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

type Question = {
  title: string;
  detail?: string;
  initial?: string;
  accept?: string;
};
type Ask = (question: Question) => Promise<string | null>;
const DialogContext = createContext<Ask>(async () => null);

export function useActionDialog() {
  return useContext(DialogContext);
}

export function ActionDialogs({ children }: { children: ReactNode }) {
  const [question, setQuestion] = useState<Question>();
  const resolver = useRef<((value: string | null) => void) | undefined>(
    undefined,
  );
  const opener = useRef<HTMLElement | undefined>(undefined);
  const ask = useCallback<Ask>((question) => {
    if (resolver.current) return Promise.resolve(null);
    opener.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : undefined;
    return new Promise((resolve) => {
      resolver.current = resolve;
      setQuestion(question);
    });
  }, []);
  const answer = (value: string | null) => {
    const resolve = resolver.current;
    const previous = opener.current;
    resolver.current = undefined;
    setQuestion(undefined);
    resolve?.(value);
    requestAnimationFrame(() => {
      if (!resolver.current && previous?.isConnected)
        previous.focus({ preventScroll: true });
    });
  };
  useEffect(
    () => () => {
      resolver.current?.(null);
      resolver.current = undefined;
    },
    [],
  );
  return (
    <DialogContext.Provider value={ask}>
      {children}
      {question && <ActionPanel question={question} answer={answer} />}
    </DialogContext.Provider>
  );
}

function ActionPanel({
  question,
  answer,
}: {
  question: Question;
  answer: (value: string | null) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const label = useId();
  const [text, setText] = useState(question.initial ?? "");
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      className={
        "actionDialog" +
        (typeof document !== "undefined" && document.querySelector("main.dark")
          ? " dark"
          : "")
      }
      ref={dialog}
      aria-labelledby={label}
      onCancel={(event) => {
        event.preventDefault();
        dialog.current?.close();
        answer(null);
      }}
    >
      <form
        method="dialog"
        onSubmit={(event) => {
          event.preventDefault();
          dialog.current?.close();
          answer(text);
        }}
      >
        <h2 id={label}>{question.title}</h2>
        {question.detail && <p>{question.detail}</p>}
        {question.initial !== undefined && (
          <input
            aria-label={question.title}
            autoFocus
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        )}
        <div className="bar">
          <button
            type="button"
            autoFocus={question.initial === undefined}
            onClick={() => {
              dialog.current?.close();
              answer(null);
            }}
          >
            Zrušit
          </button>
          <button type="submit" className="primary">
            {question.accept ?? "Potvrdit"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
