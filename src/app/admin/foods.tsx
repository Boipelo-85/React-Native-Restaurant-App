import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { deleteMenuItem, listMenuItems, saveMenuItem } from '@/services/menuService';
import type { Food } from '@/types/food';

export default function FoodsPage() {
  const [items, setItems] = useState<Food[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [editingId, setEditingId] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const refresh = useCallback(async () => { try { setItems(await listMenuItems()); setMessage(''); } catch { setMessage('Could not load the menu. Check the database connection and permissions.'); } finally { setLoading(false); } }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  async function submit() {
    const amount = Number(price);
    if (!name.trim() || !Number.isFinite(amount) || amount <= 0) { setMessage('Enter a food name and a valid price.'); return; }
    try {
      await saveMenuItem({ id: editingId, name: name.trim(), description: description.trim(), price: amount, categoryId, available: true });
      setName(''); setDescription(''); setPrice(''); setCategoryId(''); setEditingId(undefined); setMessage('Menu item saved.'); await refresh();
    } catch { setMessage('Could not save this item. Make sure you are signed in as an administrator.'); }
  }
  async function remove(id: string) { try { await deleteMenuItem(id); await refresh(); } catch { setMessage('Could not delete this item.'); } }
  async function toggle(item: Food) { try { await saveMenuItem({ ...item, available: !item.available }); await refresh(); } catch { setMessage('Could not update availability.'); } }

  return <AdminLayout title="Food items" description="Create and update your menu, prices, and availability.">
    <View style={styles.panel}><Text style={styles.heading}>{editingId ? 'Edit menu item' : 'Add a food item'}</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Item name" placeholderTextColor="#999" style={styles.input}/>
      <TextInput value={description} onChangeText={setDescription} placeholder="Description" placeholderTextColor="#999" style={styles.input}/>
      <TextInput value={price} onChangeText={setPrice} placeholder="Price in ZAR" placeholderTextColor="#999" keyboardType="decimal-pad" style={styles.input}/>
      <View style={styles.actions}><Pressable onPress={submit} style={styles.primary}><Text style={styles.primaryText}>{editingId ? 'Save changes' : 'Add to menu'}</Text></Pressable>{editingId && <Pressable onPress={()=>{setEditingId(undefined);setName('');setDescription('');setPrice('');setCategoryId('');}} style={styles.secondary}><Text style={styles.secondaryText}>Cancel</Text></Pressable>}</View>
    </View>
    <View style={styles.panel}><View style={styles.listHeading}><Text style={styles.heading}>Menu items</Text><Text style={styles.count}>{items.length} items</Text></View>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {loading ? <ActivityIndicator color="#a44732" style={{padding:20}}/> : items.length === 0 ? <Text style={styles.empty}>No menu items yet. Add the first item above.</Text> : items.map(item=><View key={item.id} style={styles.row}><View style={{flex:1}}><Text style={styles.name}>{item.name}</Text><Text style={styles.description}>{item.description || 'No description'}</Text></View><Text style={styles.price}>R {item.price.toFixed(2)}</Text><Text style={[styles.availability,{color:item.available?'#3d805d':'#a64732'}]}>{item.available?'Available':'Hidden'}</Text><Pressable onPress={()=>{setEditingId(item.id);setName(item.name);setDescription(item.description??'');setPrice(String(item.price));setCategoryId(item.categoryId);}}><Text style={styles.actionText}>Edit</Text></Pressable><Pressable onPress={()=>void toggle(item)}><Text style={styles.actionText}>{item.available?'Hide':'Show'}</Text></Pressable><Pressable onPress={()=>void remove(item.id)}><Text style={styles.deleteText}>Delete</Text></Pressable></View>)}
    </View>
  </AdminLayout>;
}

const styles=StyleSheet.create({panel:{backgroundColor:'#fff',borderWidth:1,borderColor:'#ecece8',borderRadius:14,padding:20,marginBottom:16},heading:{fontSize:14,fontWeight:'700',color:'#2d2d28',marginBottom:15},input:{height:44,borderWidth:1,borderColor:'#e5e5df',borderRadius:8,paddingHorizontal:12,fontSize:13,color:'#292923',marginBottom:10},actions:{flexDirection:'row',gap:9,marginTop:2},primary:{backgroundColor:'#a94430',paddingHorizontal:16,paddingVertical:11,borderRadius:8},primaryText:{fontSize:12,fontWeight:'700',color:'#fff'},secondary:{paddingHorizontal:15,paddingVertical:11},secondaryText:{fontSize:12,color:'#686860'},listHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},count:{fontSize:10,color:'#88887e'},message:{fontSize:12,color:'#a44732',marginBottom:10},empty:{fontSize:12,color:'#88887e',paddingVertical:18},row:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:14,borderTopWidth:1,borderTopColor:'#f0f0ec'},name:{fontSize:12,fontWeight:'700',color:'#35352f'},description:{fontSize:10,color:'#85857b',marginTop:4},price:{fontSize:11,fontWeight:'600',color:'#4b4b44'},availability:{fontSize:10,width:66},actionText:{fontSize:10,color:'#a44732',fontWeight:'600'},deleteText:{fontSize:10,color:'#a6372a'}});

