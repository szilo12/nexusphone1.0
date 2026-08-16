import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { SEED_CONTACTS } from "../data";
import type { Contact } from "../types";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";

const uid = () => Math.random().toString(36).slice(2, 10);

type ContactsContextType = {
  contacts: Contact[];
  setContacts: (contacts: Contact[]) => void;
  addContact: (c: Omit<Contact, "id">) => void;
  editContact: (contact: Contact) => void;
  removeContact: (id: string) => void;
  toggleFavorite: (id: string) => void;
  blockContact: (number: string) => void;
  unblockContact: (number: string) => void;
};

const ContactsContext = createContext<ContactsContextType | null>(null);

export function ContactsProvider({ children }: { children: ReactNode }) {
  const [contacts, setContactsState] = useState<Contact[]>(SEED_CONTACTS);

  // NUI Event Listeners
  useNuiEvent<Contact[]>("setContacts", (data) => {
    if (Array.isArray(data)) {
      setContactsState(data);
    }
  });

  useNuiEvent<Contact>("contacts:addContact", (contact) => {
    if (contact && contact.id) {
      setContactsState((prev) => [...prev.filter((c) => c.id !== contact.id), contact]);
    }
  });

  useNuiEvent<{ id: string }>("contacts:removeContact", (data) => {
    if (data?.id) {
      setContactsState((prev) => prev.filter((c) => c.id !== data.id));
    }
  });

  const addContact = useCallback((c: Omit<Contact, "id">) => {
    const newContact = { id: uid(), ...c };
    setContactsState((prev) => [...prev, newContact]);

    if (isFiveMEnv()) {
      fetchNui("addContact", newContact);
    }
  }, []);

  const editContact = useCallback((contact: Contact) => {
    setContactsState((prev) =>
      prev.map((c) => (c.id === contact.id ? contact : c)),
    );

    if (isFiveMEnv()) {
      fetchNui("editContact", contact);
    }
  }, []);

  const removeContact = useCallback((id: string) => {
    setContactsState((prev) => prev.filter((c) => c.id !== id));

    if (isFiveMEnv()) {
      fetchNui("removeContact", { id });
    }
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setContactsState((prev) =>
      prev.map((c) => (c.id === id ? { ...c, favorite: !c.favorite } : c)),
    );

    if (isFiveMEnv()) {
      fetchNui("toggleFavoriteContact", { id });
    }
  }, []);

  const blockContact = useCallback((number: string) => {
    setContactsState((prev) =>
      prev.map((c) => (c.number === number ? { ...c, blocked: true } : c)),
    );

    if (isFiveMEnv()) {
      fetchNui("blockNumber", { number });
    }
  }, []);

  const unblockContact = useCallback((number: string) => {
    setContactsState((prev) =>
      prev.map((c) => (c.number === number ? { ...c, blocked: false } : c)),
    );

    if (isFiveMEnv()) {
      fetchNui("unblockNumber", { number });
    }
  }, []);

  return (
    <ContactsContext.Provider
      value={{
        contacts,
        setContacts: setContactsState,
        addContact,
        editContact,
        removeContact,
        toggleFavorite,
        blockContact,
        unblockContact,
      }}
    >
      {children}
    </ContactsContext.Provider>
  );
}

export function useContactsStore() {
  const ctx = useContext(ContactsContext);
  if (!ctx) throw new Error("useContactsStore must be used inside <ContactsProvider>");
  return ctx;
}
