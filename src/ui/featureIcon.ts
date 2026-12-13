// Ikony funkcji gry (okna „Nowa funkcja”, zamknięta funkcja, koniec samouczka).
import { resUrl } from '../art/render';
import type { FeatureId } from '../data';

const FEATURE_ICON: Record<FeatureId, string> = {
  bohater: 'moc', zadania: 'trofeum', nauka: 'ksiega', sklep: 'klejnot', auto: 'kowadlo', umiejetnosci: 'zwoj', krainy: 'swieca',
  lochy: 'klucz', klan: 'moneta', czat: 'pieczec', runy: 'runa', arena: 'puchar', chowance: 'jajo2', wierzchowce: 'siodlo',
};
export const featureIcon = (id: FeatureId) => resUrl(FEATURE_ICON[id]);
