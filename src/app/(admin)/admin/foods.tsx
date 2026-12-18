import { AdminLayout } from "@/components/admin/AdminLayout";
import { MenuItemOptionsEditor } from "@/components/admin/MenuItemOptionsEditor";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import {
    deleteCategory,
    listCategories,
    saveCategory,
    type AdminCategory,
} from "@/services/categoryService";
import {
    deleteMenuItem,
    listMenuItems,
    saveMenuItem,
} from "@/services/menuService";
import { uploadMenuImage } from "@/services/storageService";
import type { Food } from "@/types/food";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
    View, } from "react-native";
import { AppText as Text } from '@/components/common/AppText';

export default function FoodsPage() {
  const [items, setItems] = useState<Food[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageBusy, setImageBusy] = useState(false);
  const [optionsForId, setOptionsForId] = useState<string>();
  const [categoryName, setCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState<string>();
  const [editingId, setEditingId] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    try {
      const [menu, categoryList] = await Promise.all([
        listMenuItems(),
        listCategories(),
      ]);
      setItems(menu);
      setCategories(categoryList);
      setMessage("");
    } catch {
      setMessage(
        "Could not load menu data. Check the database connection and administrator permissions.",
      );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const initialLoad = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(initialLoad);
  }, [refresh]);

  async function submitItem() {
    const amount = Number(price);
    if (!name.trim() || !Number.isFinite(amount) || amount <= 0) {
      setMessage("Enter a food name and a valid price.");
      return;
    }
    try {
      const existing = editingId
        ? items.find((item) => item.id === editingId)
        : undefined;
      await saveMenuItem({
        id: editingId,
        name: name.trim(),
        description: description.trim(),
        price: amount,
        categoryId,
        available: existing?.available ?? true,
        imageUrl: imageUrl || undefined,
        sortOrder: existing?.sortOrder,
      });
      resetItemForm();
      setMessage("Menu item saved.");
      await refresh();
    } catch {
      setMessage(
        "Could not save this item. Check the category and administrator permissions.",
      );
    }
  }

  function resetItemForm() {
    setName("");
    setDescription("");
    setPrice("");
    setCategoryId("");
    setImageUrl("");
    setEditingId(undefined);
  }

  async function choosePhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setMessage("Photo access is needed to upload menu images.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [4, 3], quality: 0.85 });
    const asset = result.assets?.[0];
    if (result.canceled || !asset) return;
    setImageBusy(true);
    setMessage("");
    try {
      const response = await fetch(asset.uri);
      const buffer = await response.arrayBuffer();
      const contentType = asset.mimeType ?? "image/jpeg";
      setImageUrl(await uploadMenuImage(asset.fileName ?? `menu-${Date.now()}.jpg`, buffer, contentType));
    } catch {
      setMessage("Could not upload that photo. Try a JPG, PNG or WebP under 5 MB.");
    } finally {
      setImageBusy(false);
    }
  }

  async function submitCategory() {
    if (!categoryName.trim()) {
      setMessage("Enter a category name.");
      return;
    }
    try {
      const existing = categories.find(category => category.id === editingCategoryId);
      await saveCategory({ id: editingCategoryId, name: categoryName, description: existing?.description, active: existing?.active, sortOrder: existing?.sortOrder });
      setCategoryName("");
      setEditingCategoryId(undefined);
      setMessage("Category saved.");
      await refresh();
    } catch {
      setMessage(
        "Could not save the category. The name may already be in use.",
      );
    }
  }

  async function toggleCategory(category: AdminCategory) {
    try {
      await saveCategory({ ...category, active: !category.active });
      await refresh();
    } catch {
      setMessage("Could not update the category.");
    }
  }

  async function removeCategory(id: string) {
    try {
      await deleteCategory(id);
      if (categoryId === id) setCategoryId("");
      setMessage("Category deleted. Food items in it are now uncategorized.");
      await refresh();
    } catch {
      setMessage("Could not delete this category.");
    }
  }

  async function removeItem(id: string) {
    try {
      await deleteMenuItem(id);
      await refresh();
    } catch {
      setMessage("Could not delete this item.");
    }
  }
  async function toggleItem(item: Food) {
    try {
      await saveMenuItem({ ...item, available: !item.available });
      await refresh();
    } catch {
      setMessage("Could not update availability.");
    }
  }

  return (
    <AdminLayout
      title="Food items"
      description="Organize categories and manage menu items, prices, and availability."
    >
      <View style={styles.panel}>
        <Text style={styles.heading}>
          {editingId ? "Edit menu item" : "Add a food item"}
        </Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Item name"
          placeholderTextColor="#999"
          style={styles.input}
        />
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Description"
          placeholderTextColor="#999"
          style={styles.input}
        />
        <TextInput
          value={price}
          onChangeText={setPrice}
          placeholder="Price in ZAR"
          placeholderTextColor="#999"
          keyboardType="decimal-pad"
          style={styles.input}
        />
        <Text style={styles.label}>FOOD PHOTO</Text>
        <View style={styles.photoRow}>
          {imageUrl ? <Image source={{ uri: imageUrl }} style={styles.photoPreview} contentFit="cover" /> : <View style={[styles.photoPreview, styles.photoPlaceholder]}><Text style={styles.photoPlaceholderText}>No photo</Text></View>}
          <View style={styles.photoActions}>
            <Pressable disabled={imageBusy} onPress={() => void choosePhoto()} style={styles.photoButton}>
              <Text style={styles.photoButtonText}>{imageBusy ? "Uploading…" : imageUrl ? "Change photo" : "Choose photo"}</Text>
            </Pressable>
            {!!imageUrl && <Pressable onPress={() => setImageUrl("")}><Text style={styles.deleteText}>Remove</Text></Pressable>}
          </View>
        </View>
        <Text style={styles.label}>Category (optional)</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          <Pressable
            onPress={() => setCategoryId("")}
            style={[styles.chip, !categoryId && styles.chipSelected]}
          >
            <Text
              style={[styles.chipText, !categoryId && styles.chipTextSelected]}
            >
              Uncategorized
            </Text>
          </Pressable>
          {categories
            .filter((category) => category.active)
            .map((category) => (
              <Pressable
                key={category.id}
                onPress={() => setCategoryId(category.id)}
                style={[
                  styles.chip,
                  categoryId === category.id && styles.chipSelected,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    categoryId === category.id && styles.chipTextSelected,
                  ]}
                >
                  {category.name}
                </Text>
              </Pressable>
            ))}
        </ScrollView>
        <View style={styles.actions}>
          <Pressable onPress={() => void submitItem()} style={styles.primary}>
            <Text style={styles.primaryText}>
              {editingId ? "Save changes" : "Add to menu"}
            </Text>
          </Pressable>
          {editingId && (
            <Pressable onPress={resetItemForm} style={styles.secondary}>
              <Text style={styles.secondaryText}>Cancel</Text>
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.panel}>
        <Text style={styles.heading}>Categories</Text>
        <View style={styles.categoryForm}>
          <TextInput
            value={categoryName}
            onChangeText={setCategoryName}
            placeholder={
              editingCategoryId ? "Rename category" : "New category name"
            }
            placeholderTextColor="#999"
            style={[styles.input, styles.categoryInput]}
          />
          <Pressable
            onPress={() => void submitCategory()}
            style={styles.primary}
          >
            <Text style={styles.primaryText}>
              {editingCategoryId ? "Save" : "Add"}
            </Text>
          </Pressable>
          {editingCategoryId && (
            <Pressable
              onPress={() => {
                setEditingCategoryId(undefined);
                setCategoryName("");
              }}
              style={styles.secondary}
            >
              <Text style={styles.secondaryText}>Cancel</Text>
            </Pressable>
          )}
        </View>
        {categories.length === 0 ? (
          <Text style={styles.empty}>No categories yet. Add one above.</Text>
        ) : (
          categories.map((category) => (
            <View key={category.id} style={styles.categoryRow}>
              <Text style={styles.categoryLabel}>{category.name}</Text>
              <Text
                style={[
                  styles.availability,
                  { color: category.active ? "#3d805d" : "#a64732" },
                ]}
              >
                {category.active ? "Active" : "Hidden"}
              </Text>
              <Pressable
                onPress={() => {
                  setEditingCategoryId(category.id);
                  setCategoryName(category.name);
                }}
              >
                <Text style={styles.actionText}>Rename</Text>
              </Pressable>
              <Pressable onPress={() => void toggleCategory(category)}>
                <Text style={styles.actionText}>
                  {category.active ? "Hide" : "Show"}
                </Text>
              </Pressable>
              <Pressable onPress={() => void removeCategory(category.id)}>
                <Text style={styles.deleteText}>Delete</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      <View style={styles.panel}>
        <View style={styles.listHeading}>
          <Text style={styles.heading}>Menu items</Text>
          <Text style={styles.count}>{items.length} items</Text>
        </View>
        {message ? <Text style={styles.message}>{message}</Text> : null}
        {loading ? (
          <ActivityIndicator color="#a44732" style={{ padding: 20 }} />
        ) : items.length === 0 ? (
          <Text style={styles.empty}>
            No menu items yet. Add the first item above.
          </Text>
        ) : (
          items.map((item) => (
            <View key={item.id}>
            <View style={styles.row}>
              {item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={styles.rowThumb} contentFit="cover" /> : <View style={[styles.rowThumb, styles.photoPlaceholder]} />}
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.description}>
                  {item.description || "No description"}
                </Text>
                <Text style={styles.categoryHint}>
                  {categories.find(
                    (category) => category.id === item.categoryId,
                  )?.name ?? "Uncategorized"}
                </Text>
              </View>
              <Text style={styles.price}>R {item.price.toFixed(2)}</Text>
              <Text
                style={[
                  styles.availability,
                  { color: item.available ? "#3d805d" : "#a64732" },
                ]}
              >
                {item.available ? "Available" : "Hidden"}
              </Text>
              <Pressable
                onPress={() => {
                  setEditingId(item.id);
                  setName(item.name);
                  setDescription(item.description ?? "");
                  setPrice(String(item.price));
                  setCategoryId(item.categoryId);
                  setImageUrl(item.imageUrl ?? "");
                }}
              >
                <Text style={styles.actionText}>Edit</Text>
              </Pressable>
              <Pressable onPress={() => setOptionsForId(optionsForId === item.id ? undefined : item.id)}>
                <Text style={styles.actionText}>{optionsForId === item.id ? "Hide options" : "Options"}</Text>
              </Pressable>
              <Pressable onPress={() => void toggleItem(item)}>
                <Text style={styles.actionText}>
                  {item.available ? "Hide" : "Show"}
                </Text>
              </Pressable>
              <Pressable onPress={() => void removeItem(item.id)}>
                <Text style={styles.deleteText}>Delete</Text>
              </Pressable>
            </View>
            {optionsForId === item.id && (
              <MenuItemOptionsEditor foodItemId={item.id} onChanged={() => void refresh()} />
            )}
            </View>
          ))
        )}
      </View>
    </AdminLayout>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ecece8",
    borderRadius: 14,
    padding: 20,
    marginBottom: 16,
  },
  heading: {
    fontSize: 14,
    fontWeight: "700",
    color: "#2d2d28",
    marginBottom: 15,
  },
  label: { fontSize: 11, color: "#686860", marginBottom: 7 },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: "#e5e5df",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    color: "#292923",
    marginBottom: 10,
  },
  actions: { flexDirection: "row", gap: 9, marginTop: 9, alignItems: "center" },
  primary: {
    backgroundColor: "#a94430",
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { fontSize: 12, fontWeight: "700", color: "#fff" },
  secondary: { paddingHorizontal: 12, paddingVertical: 11 },
  secondaryText: { fontSize: 12, color: "#686860" },
  chips: { gap: 8, paddingBottom: 2 },
  chip: {
    borderWidth: 1,
    borderColor: "#deded7",
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipSelected: { borderColor: "#a94430", backgroundColor: "#fbefec" },
  chipText: { fontSize: 11, color: "#55554e" },
  chipTextSelected: { color: "#a94430", fontWeight: "700" },
  categoryForm: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  categoryInput: { flex: 1 },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#f0f0ec",
  },
  categoryLabel: { flex: 1, fontSize: 12, fontWeight: "600", color: "#35352f" },
  listHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  count: { fontSize: 10, color: "#88887e" },
  message: { fontSize: 12, color: "#a44732", marginBottom: 10 },
  empty: { fontSize: 12, color: "#88887e", paddingVertical: 18 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: "#f0f0ec",
  },
  name: { fontSize: 12, fontWeight: "700", color: "#35352f" },
  description: { fontSize: 10, color: "#85857b", marginTop: 4 },
  categoryHint: { fontSize: 10, color: "#a44732", marginTop: 4 },
  photoRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 4 },
  photoPreview: { width: 96, height: 72, borderRadius: 10, backgroundColor: "#f0ece6" },
  photoPlaceholder: { alignItems: "center", justifyContent: "center" },
  photoPlaceholderText: { fontSize: 9, color: "#a39a90" },
  photoActions: { gap: 8, alignItems: "flex-start" },
  photoButton: { borderWidth: 1, borderColor: "#deded7", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  photoButtonText: { fontSize: 11, fontWeight: "700", color: "#a44732" },
  rowThumb: { width: 44, height: 44, borderRadius: 8, backgroundColor: "#f0ece6" },
  price: { fontSize: 11, fontWeight: "600", color: "#4b4b44" },
  availability: { fontSize: 10, width: 55 },
  actionText: { fontSize: 10, color: "#a44732", fontWeight: "600" },
  deleteText: { fontSize: 10, color: "#a6372a" },
});
