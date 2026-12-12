import { useState, type ChangeEvent, type FormEvent } from 'react';
import { BookOpen, Hammer, Upload, X } from 'lucide-react';
import { apiClient } from '../lib/api';
import { BOOK_CATEGORIES, HOUSEHOLD_CATEGORIES, type Item, type ItemCondition, type ItemType } from '../types';

interface ItemFormModalProps {
  existingItem?: Item | null;
  defaultLocation?: string;
  onClose: () => void;
  onSaved: (item: Item) => void;
}

export function ItemFormModal({ existingItem, defaultLocation = '', onClose, onSaved }: ItemFormModalProps) {
  const isEditing = Boolean(existingItem);
  const [itemType, setItemType] = useState<ItemType>(existingItem?.itemType ?? 'book');
  const [title, setTitle] = useState(existingItem?.title ?? '');
  const [category, setCategory] = useState(
    existingItem?.category ?? (existingItem?.itemType === 'household' ? HOUSEHOLD_CATEGORIES[0] : BOOK_CATEGORIES[0])
  );
  const [authorOrBrand, setAuthorOrBrand] = useState(existingItem?.authorOrBrand ?? '');
  const [condition, setCondition] = useState<ItemCondition>(existingItem?.condition ?? 'Good');
  const [location, setLocation] = useState(existingItem?.location ?? defaultLocation);
  const [description, setDescription] = useState(existingItem?.description ?? '');
  const [pickupNotes, setPickupNotes] = useState(existingItem?.pickupNotes ?? '');
  const [maxLoanDays, setMaxLoanDays] = useState(existingItem?.maxLoanDays ?? 14);
  const [imageUrl, setImageUrl] = useState(existingItem?.imageUrl ?? '');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const categories = itemType === 'book' ? BOOK_CATEGORIES : HOUSEHOLD_CATEGORIES;

  function handleTypeSwitch(next: ItemType) {
    if (isEditing) return;
    setItemType(next);
    const nextCats = next === 'book' ? BOOK_CATEGORIES : HOUSEHOLD_CATEGORIES;
    if (!nextCats.includes(category)) setCategory(nextCats[0]);
    setMaxLoanDays(next === 'book' ? 14 : 5);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('itemType', itemType);
      formData.append('category', category);
      formData.append('authorOrBrand', authorOrBrand);
      formData.append('condition', condition);
      formData.append('location', location);
      formData.append('description', description);
      formData.append('pickupNotes', pickupNotes);
      formData.append('maxLoanDays', String(maxLoanDays));
      if (selectedFile) {
        formData.append('image', selectedFile);
      } else {
        formData.append('imageUrl', imageUrl);
      }

      const res = existingItem
        ? await apiClient.put<{ item: Item }>(`/items/${existingItem.id}`, formData)
        : await apiClient.post<{ item: Item }>('/items', formData);

      onSaved(res.data.item);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save item');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs" onClick={onClose}>
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5DDD0] px-6 py-4">
          <h2 className="font-display text-xl font-bold">
            {isEditing ? 'Edit Item Listing' : 'Share a Book or Household Item'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-full border border-[#E5DDD0] bg-[#F7F3EB] hover:bg-[#EFE8DC]"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 overflow-y-auto p-6">
          {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</div>}

          {!isEditing && (
            <div>
              <label className="mb-1.5 block text-sm font-semibold">Item Type</label>
              <div className="inline-flex rounded-full border border-[#E5DDD0] bg-[#F3EDE3] p-1">
                <button
                  type="button"
                  onClick={() => handleTypeSwitch('book')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold ${
                    itemType === 'book' ? 'bg-white text-[#1E2420] shadow-xs' : 'text-[#5A635D]'
                  }`}
                >
                  <BookOpen size={15} /> Book
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeSwitch('household')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold ${
                    itemType === 'household' ? 'bg-white text-[#1E2420] shadow-xs' : 'text-[#5A635D]'
                  }`}
                >
                  <Hammer size={15} /> Household Item
                </button>
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-semibold">Title *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={itemType === 'book' ? 'e.g. Dune' : 'e.g. Bosch Orbital Sander'}
                className="w-full rounded-xl border border-[#D4C8B6] px-3.5 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">
                {itemType === 'book' ? 'Author' : 'Brand / Model'}
              </label>
              <input
                value={authorOrBrand}
                onChange={(e) => setAuthorOrBrand(e.target.value)}
                placeholder={itemType === 'book' ? 'e.g. Frank Herbert' : 'e.g. Bosch ROS20VSC'}
                className="w-full rounded-xl border border-[#D4C8B6] px-3.5 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-semibold">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[#D4C8B6] bg-white px-3 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">Condition</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ItemCondition)}
                className="w-full rounded-xl border border-[#D4C8B6] bg-white px-3 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
              >
                <option value="Like New">Like New</option>
                <option value="Good">Good</option>
                <option value="Well-Loved">Well-Loved</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">Location *</label>
              <input
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Neighborhood / Area"
                className="w-full rounded-xl border border-[#D4C8B6] px-3.5 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">Description *</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include edition, included accessories, or helpful notes..."
              className="w-full rounded-xl border border-[#D4C8B6] px-3.5 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-semibold">Max Loan Duration (days)</label>
              <input
                type="number"
                min={1}
                max={60}
                value={maxLoanDays}
                onChange={(e) => setMaxLoanDays(Number(e.target.value))}
                className="w-full rounded-xl border border-[#D4C8B6] px-3.5 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">Pickup Instructions</label>
              <input
                value={pickupNotes}
                onChange={(e) => setPickupNotes(e.target.value)}
                placeholder="e.g. Porch pickup evenings"
                className="w-full rounded-xl border border-[#D4C8B6] px-3.5 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">Item Photo (upload file or paste URL)</label>
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D4C8B6] bg-[#F7F3EB] px-4 py-2 text-xs font-semibold hover:bg-[#EFE8DC]">
                <Upload size={14} />
                {selectedFile ? selectedFile.name : 'Choose Image'}
                <input type="file" accept="image/*" hidden onChange={handleFileChange} />
              </label>
              <input
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  setSelectedFile(null);
                  setPreviewUrl('');
                }}
                placeholder="Or paste image URL..."
                className="min-w-[200px] flex-1 rounded-xl border border-[#D4C8B6] px-3.5 py-2 text-sm focus:border-[#1F4E3D] focus:outline-none"
              />
            </div>
            {previewUrl && (
              <img src={previewUrl} alt="Preview" className="mt-2 h-24 w-32 rounded-lg border border-[#E5DDD0] object-cover" />
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E5DDD0] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#D4C8B6] bg-white px-5 py-2 text-sm font-semibold hover:bg-[#F7F3EB]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#1F4E3D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#173C2F] disabled:opacity-50"
            >
              {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
