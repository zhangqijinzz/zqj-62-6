import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  StreetArchive,
  MovingRecord,
  CityStory,
  IdentityCard,
  UserProfile,
  PackedItem,
  FamilyMember,
} from '@/types'
import { cityStories as initialCityStories } from '@/data/cityStories'

interface AppState {
  profile: UserProfile
  archives: StreetArchive[]
  movingRecords: MovingRecord[]
  currentPackingItems: PackedItem[]
  cityStories: CityStory[]
  identityCards: IdentityCard[]
  familyMembers: FamilyMember[]
  setProfile: (profile: UserProfile) => void
  addArchive: (archive: StreetArchive) => void
  removeArchive: (id: string) => void
  addMovingRecord: (record: MovingRecord) => void
  setCurrentPackingItems: (items: PackedItem[]) => void
  unlockStory: (storyId: string) => void
  addIdentityCard: (card: IdentityCard) => void
  addFamilyMember: (member: FamilyMember) => void
  updateFamilyMember: (id: string, updates: Partial<FamilyMember>) => void
  removeFamilyMember: (id: string) => void
  assignRecordToMember: (recordId: string, memberId: string | null) => void
  batchAssignRecordsToMember: (recordIds: string[], memberId: string | null) => void
  getUnassignedRecords: () => MovingRecord[]
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      profile: {
        nickname: '流动少年',
        avatar: '🧑',
      },
      archives: [],
      movingRecords: [],
      currentPackingItems: [],
      cityStories: initialCityStories,
      identityCards: [],
      familyMembers: [],
      setProfile: (profile) => set({ profile }),
      addArchive: (archive) =>
        set((state) => ({ archives: [archive, ...state.archives] })),
      removeArchive: (id) =>
        set((state) => ({ archives: state.archives.filter((a) => a.id !== id) })),
      addMovingRecord: (record) =>
        set((state) => ({ movingRecords: [record, ...state.movingRecords] })),
      setCurrentPackingItems: (items) => set({ currentPackingItems: items }),
      unlockStory: (storyId) =>
        set((state) => ({
          cityStories: state.cityStories.map((s) =>
            s.id === storyId ? { ...s, unlocked: true } : s,
          ),
        })),
      addIdentityCard: (card) =>
        set((state) => ({ identityCards: [card, ...state.identityCards] })),
      addFamilyMember: (member) =>
        set((state) => ({ familyMembers: [...state.familyMembers, member] })),
      updateFamilyMember: (id, updates) =>
        set((state) => ({
          familyMembers: state.familyMembers.map((m) =>
            m.id === id ? { ...m, ...updates } : m,
          ),
        })),
      removeFamilyMember: (id) =>
        set((state) => ({
          familyMembers: state.familyMembers.filter((m) => m.id !== id),
          movingRecords: state.movingRecords.map((r) =>
            r.memberId === id ? { ...r, memberId: null } : r,
          ),
        })),
      assignRecordToMember: (recordId, memberId) =>
        set((state) => ({
          movingRecords: state.movingRecords.map((r) =>
            r.id === recordId ? { ...r, memberId } : r,
          ),
        })),
      batchAssignRecordsToMember: (recordIds, memberId) =>
        set((state) => ({
          movingRecords: state.movingRecords.map((r) =>
            recordIds.includes(r.id) ? { ...r, memberId } : r,
          ),
        })),
      getUnassignedRecords: () =>
        get().movingRecords.filter((r) => !r.memberId),
    }),
    {
      name: 'street-museum-storage',
    },
  ),
)
