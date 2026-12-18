import { AppText as Text } from "@/components/common/AppText";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    TextInput,
    View,
} from "react-native";

import {
    deleteFoodOption,
    deleteOptionGroup,
    listFoodOptions,
    saveFoodOption,
    saveOptionGroup,
} from "@/services/menuService";
import type { FoodOptionGroup } from "@/types/menu-options";

type GroupDraft = {
  id?: string;
  name: string;
  min_select: string;
  max_select: string;
  required: boolean;
};
const emptyDraft: GroupDraft = {
  name: "",
  min_select: "0",
  max_select: "1",
  required: false,
};

export function MenuItemOptionsEditor({
  foodItemId,
  onChanged,
}: {
  foodItemId: string;
  onChanged?: () => void;
}) {
  const [groups, setGroups] = useState<FoodOptionGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<GroupDraft>(emptyDraft);
  const [optionDrafts, setOptionDrafts] = useState<
    Record<string, { name: string; price: string }>
  >({});

  const refresh = useCallback(async () => {
    try {
      setGroups(await listFoodOptions(foodItemId));
      setMessage("");
    } catch {
      setMessage("Could not load option groups.");
    } finally {
      setLoading(false);
    }
  }, [foodItemId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      setDraft(emptyDraft);
      void refresh();
    }, 0);
    return () => clearTimeout(timer);
  }, [refresh]);

  async function submitGroup() {
    const min = Number(draft.min_select);
    const max = Number(draft.max_select);
    if (
      !draft.name.trim() ||
      !Number.isInteger(min) ||
      !Number.isInteger(max) ||
      min < 0 ||
      max < min
    ) {
      setMessage(
        "Enter a group name and valid min/max values (max must be at least min).",
      );
      return;
    }
    try {
      await saveOptionGroup({
        id: draft.id,
        food_item_id: foodItemId,
        name: draft.name.trim(),
        min_select: min,
        max_select: max,
        required: draft.required,
      });
      setDraft(emptyDraft);
      setMessage("Option group saved.");
      await refresh();
      onChanged?.();
    } catch {
      setMessage("Could not save this option group.");
    }
  }

  async function removeGroup(id: string) {
    try {
      await deleteOptionGroup(id);
      await refresh();
      onChanged?.();
    } catch {
      setMessage("Could not delete this group.");
    }
  }

  async function addOption(group: FoodOptionGroup) {
    const draftOption = optionDrafts[group.id] ?? { name: "", price: "0" };
    const price = Number(draftOption.price);
    if (!draftOption.name.trim() || !Number.isFinite(price) || price < 0) {
      setMessage("Enter an option name and a valid price.");
      return;
    }
    try {
      await saveFoodOption({
        group_id: group.id,
        name: draftOption.name.trim(),
        price,
        is_available: true,
        sort_order: group.options.length,
      });
      setOptionDrafts((current) => ({
        ...current,
        [group.id]: { name: "", price: "0" },
      }));
      setMessage("");
      await refresh();
    } catch {
      setMessage("Could not save this option.");
    }
  }

  async function removeOption(id: string) {
    try {
      await deleteFoodOption(id);
      await refresh();
    } catch {
      setMessage("Could not delete this option.");
    }
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>Sizes, sauces & extras</Text>
      <Text style={styles.help}>
        Option groups control what customers must or may choose. Prices here are
        added to the item price at checkout.
      </Text>
      {loading ? (
        <ActivityIndicator color="#a44732" style={{ padding: 16 }} />
      ) : (
        <>
          <View style={styles.groupForm}>
            <TextInput
              value={draft.name}
              onChangeText={(value) => setDraft({ ...draft, name: value })}
              placeholder={
                draft.id ? "Rename group" : "New group name (e.g. Size, Sauce)"
              }
              placeholderTextColor="#999"
              style={[styles.input, styles.groupNameInput]}
            />
            <TextInput
              value={draft.min_select}
              onChangeText={(value) =>
                setDraft({ ...draft, min_select: value })
              }
              placeholder="Min"
              placeholderTextColor="#999"
              keyboardType="number-pad"
              style={[styles.input, styles.miniInput]}
            />
            <TextInput
              value={draft.max_select}
              onChangeText={(value) =>
                setDraft({ ...draft, max_select: value })
              }
              placeholder="Max"
              placeholderTextColor="#999"
              keyboardType="number-pad"
              style={[styles.input, styles.miniInput]}
            />
            <Pressable
              onPress={() => setDraft({ ...draft, required: !draft.required })}
              style={[
                styles.requiredToggle,
                draft.required && styles.requiredToggleActive,
              ]}
            >
              <Text
                style={[
                  styles.requiredText,
                  draft.required && styles.requiredTextActive,
                ]}
              >
                {draft.required ? "Required" : "Optional"}
              </Text>
            </Pressable>
            <View style={styles.formActions}>
              <Pressable
                onPress={() => void submitGroup()}
                style={styles.primary}
              >
                <Text style={styles.primaryText}>
                  {draft.id ? "Save group" : "Add group"}
                </Text>
              </Pressable>
              {draft.id && (
                <Pressable
                  onPress={() => setDraft(emptyDraft)}
                  style={styles.secondary}
                >
                  <Text style={styles.secondaryText}>Cancel</Text>
                </Pressable>
              )}
            </View>
          </View>

          {groups.length === 0 && !draft.id ? (
            <Text style={styles.empty}>
              No option groups yet. Add one above (e.g. “Size” with
              Small/Medium/Large).
            </Text>
          ) : (
            groups.map((group) => (
              <View key={group.id} style={styles.groupCard}>
                <View style={styles.groupHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.groupName}>{group.name}</Text>
                    <Text style={styles.groupMeta}>
                      choose {group.min_select}–{group.max_select} ·{" "}
                      {group.required ? "required" : "optional"}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() =>
                      setDraft({
                        id: group.id,
                        name: group.name,
                        min_select: String(group.min_select),
                        max_select: String(group.max_select),
                        required: group.required,
                      })
                    }
                  >
                    <Text style={styles.actionText}>Edit</Text>
                  </Pressable>
                  <Pressable onPress={() => void removeGroup(group.id)}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </Pressable>
                </View>
                {group.options.map((option) => (
                  <View key={option.id} style={styles.optionRow}>
                    <Text style={styles.optionName}>{option.name}</Text>
                    <Text style={styles.optionPrice}>
                      R {Number(option.price).toFixed(2)}
                    </Text>
                    <Text
                      style={[
                        styles.optionState,
                        { color: option.is_available ? "#3d805d" : "#a64732" },
                      ]}
                    >
                      {option.is_available ? "Active" : "Hidden"}
                    </Text>
                    <Pressable onPress={() => void removeOption(option.id)}>
                      <Text style={styles.deleteText}>Delete</Text>
                    </Pressable>
                  </View>
                ))}
                <View style={styles.optionForm}>
                  <TextInput
                    value={optionDrafts[group.id]?.name ?? ""}
                    onChangeText={(value) =>
                      setOptionDrafts((current) => ({
                        ...current,
                        [group.id]: {
                          name: value,
                          price: current[group.id]?.price ?? "0",
                        },
                      }))
                    }
                    placeholder="New option (e.g. Large)"
                    placeholderTextColor="#999"
                    style={[styles.input, styles.optionNameInput]}
                  />
                  <TextInput
                    value={optionDrafts[group.id]?.price ?? "0"}
                    onChangeText={(value) =>
                      setOptionDrafts((current) => ({
                        ...current,
                        [group.id]: {
                          name: current[group.id]?.name ?? "",
                          price: value,
                        },
                      }))
                    }
                    placeholder="Price +"
                    placeholderTextColor="#999"
                    keyboardType="decimal-pad"
                    style={[styles.input, styles.optionPriceInput]}
                  />
                  <Pressable
                    onPress={() => void addOption(group)}
                    style={styles.addOptionButton}
                  >
                    <Text style={styles.addOptionText}>Add</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
          {!!message && <Text style={styles.message}>{message}</Text>}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#f0f0ec",
    paddingTop: 14,
  },
  heading: { fontSize: 12, fontWeight: "700", color: "#35352f" },
  help: {
    fontSize: 10,
    color: "#898980",
    marginTop: 4,
    marginBottom: 10,
    lineHeight: 15,
  },
  groupForm: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
    marginBottom: 12,
  },
  input: {
    height: 38,
    borderWidth: 1,
    borderColor: "#e5e5df",
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 12,
    color: "#292923",
    backgroundColor: "#fff",
  },
  groupNameInput: { flex: 1, minWidth: 160 },
  miniInput: { width: 58, textAlign: "center" },
  requiredToggle: {
    borderWidth: 1,
    borderColor: "#deded7",
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  requiredToggleActive: { borderColor: "#a94430", backgroundColor: "#fbefeb" },
  requiredText: { fontSize: 10, color: "#686860" },
  requiredTextActive: { color: "#a94430", fontWeight: "700" },
  formActions: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    width: "100%",
  },
  primary: {
    backgroundColor: "#a94430",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: "center",
  },
  primaryText: { fontSize: 11, fontWeight: "700", color: "#fff" },
  secondary: { paddingHorizontal: 10, paddingVertical: 9 },
  secondaryText: { fontSize: 11, color: "#686860" },
  empty: { fontSize: 11, color: "#88887e", paddingVertical: 10 },
  groupCard: {
    borderWidth: 1,
    borderColor: "#efefeb",
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    backgroundColor: "#fcfcfa",
  },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  groupName: { fontSize: 12, fontWeight: "700", color: "#35352f" },
  groupMeta: {
    fontSize: 10,
    color: "#898980",
    marginTop: 2,
    textTransform: "capitalize",
  },
  actionText: { fontSize: 10, color: "#a44732", fontWeight: "600" },
  deleteText: { fontSize: 10, color: "#a6372a" },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: "#f2f2ee",
  },
  optionName: { flex: 1, fontSize: 11, color: "#4b4b44" },
  optionPrice: {
    fontSize: 10,
    color: "#77776f",
    width: 60,
    textAlign: "right",
  },
  optionState: { fontSize: 9, width: 45 },
  optionForm: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
    alignItems: "center",
  },
  optionNameInput: { flex: 1 },
  optionPriceInput: { width: 80 },
  addOptionButton: {
    backgroundColor: "#35352f",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
  },
  addOptionText: { fontSize: 11, fontWeight: "700", color: "#fff" },
  message: { fontSize: 11, color: "#a44732", marginTop: 8 },
});
