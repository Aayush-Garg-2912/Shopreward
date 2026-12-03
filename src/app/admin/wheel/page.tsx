'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminLayout } from '@/components/admin/admin-layout';
import { WheelReward, WheelConfiguration, ScratchGift } from '@/types';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import {
  Sparkles,
  PlusCircle,
  Edit2,
  Gift,
  Trash2,
  Check,
  AlertCircle,
  Plus,
  ArrowRight,
  Package,
  Layers,
  ChevronRight,
  X,
} from 'lucide-react';
import { formatINR } from '@/lib/formatters';

export default function AdminWheelPage() {
  const [wheel, setWheel] = useState<WheelConfiguration | null>(null);
  const [rewards, setRewards] = useState<WheelReward[]>([]);
  const [allScratchGifts, setAllScratchGifts] = useState<ScratchGift[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit segment modal
  const [editingReward, setEditingReward] = useState<WheelReward | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editMinBillRupees, setEditMinBillRupees] = useState(0);
  const [editWeight, setEditWeight] = useState(10);
  const [editStock, setEditStock] = useState(-1);
  const [editColor, setEditColor] = useState('#EA580C');
  const [editActive, setEditActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Add segment modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newMinBillRupees, setNewMinBillRupees] = useState(500);
  const [newWeight, setNewWeight] = useState(15);
  const [newStock, setNewStock] = useState(-1);
  const [newColor, setNewColor] = useState('#EA580C');
  const [isAdding, setIsAdding] = useState(false);

  // Scratch Gifts Modal State
  const [selectedRewardForGifts, setSelectedRewardForGifts] = useState<WheelReward | null>(null);
  const [rewardGifts, setRewardGifts] = useState<ScratchGift[]>([]);
  const [giftsLoading, setGiftsLoading] = useState(false);

  // Add Scratch Gift Sub-Form
  const [showAddGiftForm, setShowAddGiftForm] = useState(false);
  const [newGiftTitle, setNewGiftTitle] = useState('');
  const [newGiftDesc, setNewGiftDesc] = useState('');
  const [newGiftWeight, setNewGiftWeight] = useState(25);
  const [newGiftStock, setNewGiftStock] = useState(-1);
  const [isAddingGift, setIsAddingGift] = useState(false);
  const [giftError, setGiftError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [wheelRes, giftsRes] = await Promise.all([
        fetch('/api/admin/wheel'),
        fetch('/api/admin/wheel/scratch-gifts'),
      ]);

      const wheelJson = await wheelRes.json();
      if (wheelJson.success) {
        setWheel(wheelJson.data.wheel);
        setRewards(wheelJson.data.rewards || []);
      }

      const giftsJson = await giftsRes.json();
      if (giftsJson.success) {
        setAllScratchGifts(giftsJson.data || []);
      }
    } catch (err) {
      console.error('Failed to load wheel configuration:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Load gifts when a specific reward is selected
  const handleOpenGiftsModal = async (reward: WheelReward) => {
    setSelectedRewardForGifts(reward);
    setGiftsLoading(true);
    setShowAddGiftForm(false);
    setGiftError(null);

    try {
      const res = await fetch(`/api/admin/wheel/scratch-gifts?wheelRewardId=${reward.id}`);
      const json = await res.json();
      if (json.success) {
        setRewardGifts(json.data || []);
      }
    } catch {
      console.error('Failed to load scratch gifts');
    } finally {
      setGiftsLoading(false);
    }
  };

  const handleCreateGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRewardForGifts || !newGiftTitle.trim()) return;

    setIsAddingGift(true);
    setGiftError(null);

    try {
      const res = await fetch('/api/admin/wheel/scratch-gifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wheel_reward_id: selectedRewardForGifts.id,
          title: newGiftTitle.trim(),
          description: newGiftDesc.trim() || null,
          weight: Math.max(1, newGiftWeight),
          stock: newGiftStock,
          is_active: true,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setRewardGifts((prev) => [...prev, json.data]);
        setNewGiftTitle('');
        setNewGiftDesc('');
        setNewGiftWeight(25);
        setNewGiftStock(-1);
        setShowAddGiftForm(false);
        loadData(); // refresh parent count
      } else {
        setGiftError(json.error || 'Failed to add gift');
      }
    } catch {
      setGiftError('Network error adding gift');
    } finally {
      setIsAddingGift(false);
    }
  };

  const handleDeleteGift = async (giftId: string) => {
    if (!confirm('Are you sure you want to remove this scratch gift?')) return;

    try {
      const res = await fetch(`/api/admin/wheel/scratch-gifts/${giftId}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (json.success) {
        setRewardGifts((prev) => prev.filter((g) => g.id !== giftId));
        loadData();
      }
    } catch {
      console.error('Failed to delete gift');
    }
  };

  const handleToggleGiftActive = async (gift: ScratchGift) => {
    try {
      const res = await fetch(`/api/admin/wheel/scratch-gifts/${gift.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !gift.is_active }),
      });
      const json = await res.json();
      if (json.success) {
        setRewardGifts((prev) =>
          prev.map((g) => (g.id === gift.id ? { ...g, is_active: !g.is_active } : g))
        );
        loadData();
      }
    } catch {
      console.error('Failed to toggle gift status');
    }
  };

  const handleOpenEdit = (r: WheelReward) => {
    setEditingReward(r);
    setEditLabel(r.label);
    setEditMinBillRupees((r.min_bill_paise || 0) / 100);
    setEditWeight(r.weight);
    setEditStock(r.stock);
    setEditColor(r.color);
    setEditActive(r.is_active);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReward) return;

    setIsSaving(true);
    try {
      const res = await fetch(`/api/admin/wheel/${editingReward.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: editLabel.trim(),
          min_bill_paise: Math.round(editMinBillRupees * 100),
          weight: Math.max(0, editWeight),
          stock: editStock,
          color: editColor,
          is_active: editActive,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setEditingReward(null);
        loadData();
      }
    } catch (err) {
      console.error('Failed to update reward:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSegment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;

    setIsAdding(true);
    try {
      const res = await fetch('/api/admin/wheel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: newLabel.trim(),
          reward_type: 'free_gift',
          reward_value: Math.round(newMinBillRupees * 100),
          min_bill_paise: Math.round(newMinBillRupees * 100),
          weight: Math.max(1, newWeight),
          stock: newStock,
          color: newColor,
          text_color: '#FFFFFF',
          is_active: true,
          sort_order: rewards.length + 1,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setIsAddModalOpen(false);
        setNewLabel('');
        setNewMinBillRupees(500);
        setNewWeight(15);
        setNewStock(-1);
        loadData();
      }
    } catch (err) {
      console.error('Failed to add segment:', err);
    } finally {
      setIsAdding(false);
    }
  };

  const handleDeleteSegment = async (r: WheelReward) => {
    if (!confirm(`Delete wheel offer "${r.label}" and its scratch gifts?`)) return;
    try {
      const res = await fetch(`/api/admin/wheel/${r.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        loadData();
      }
    } catch (err) {
      console.error('Failed to delete segment:', err);
    }
  };

  const totalActiveWeight = rewards
    .filter((r) => r.is_active && (r.stock === -1 || r.stock > 0))
    .reduce((sum, r) => sum + r.weight, 0);

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/30">
                <Sparkles className="w-4 h-4" />
              </div>
              <span>Wheel & Scratch Rewards System</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Configure each wheel offer and define the individual surprise gifts that appear inside its scratch card.
            </p>
          </div>

          <Button
            size="md"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-2 self-start bg-slate-900 hover:bg-slate-800 text-white"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add New Wheel Offer</span>
          </Button>
        </div>

        {/* Quick System Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center font-bold">
              {rewards.length}
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Wheel Segments</span>
              <span className="text-sm font-black text-slate-900">
                {rewards.filter((r) => r.is_active).length} Active Offers
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              {allScratchGifts.length}
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Total Scratch Gifts</span>
              <span className="text-sm font-black text-slate-900">
                Across All Wheel Offers
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
              100%
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Provably Fair Selection</span>
              <span className="text-sm font-black text-slate-900">
                Server-Side Cryptographic
              </span>
            </div>
          </div>
        </div>

        {/* Wheel Rewards Table */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-slate-900">
                Active Wheel Offers & Conditions
              </h2>
              <p className="text-xs text-slate-500">
                Click &quot;Manage Scratch Gifts&quot; on any offer to choose what prizes can be won inside it.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-bold text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Offer / Condition</th>
                  <th className="py-3 px-4">Min. Shopping</th>
                  <th className="py-3 px-4">Scratch Gifts Pool</th>
                  <th className="py-3 px-4">Spin Odds</th>
                  <th className="py-3 px-4">Color</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Loading offers...
                    </td>
                  </tr>
                ) : rewards.length > 0 ? (
                  rewards.map((r) => {
                    const odds = totalActiveWeight > 0 ? ((r.weight / totalActiveWeight) * 100).toFixed(1) : '0';
                    const giftCount = allScratchGifts.filter((g) => g.wheel_reward_id === r.id).length;

                    return (
                      <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-3.5 h-3.5 rounded-full flex-shrink-0 shadow-xs"
                              style={{ backgroundColor: r.color }}
                            />
                            <div>
                              <span className="font-extrabold text-slate-900 block text-sm">
                                {r.label}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                #{r.id.slice(-6)}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-bold text-slate-700">
                          {r.min_bill_paise > 0 ? formatINR(r.min_bill_paise) : 'No Minimum'}
                        </td>

                        {/* Scratch Gifts Count & Direct Button */}
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => handleOpenGiftsModal(r)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 font-bold transition-all text-xs cursor-pointer shadow-xs active:scale-95"
                          >
                            <Gift className="w-3.5 h-3.5 text-amber-600" />
                            <span>{giftCount} Scratch Gifts</span>
                            <ChevronRight className="w-3 h-3 text-amber-500" />
                          </button>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-slate-900">{odds}%</span>
                            <span className="text-[10px] text-slate-400">({r.weight} wt)</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="font-mono text-xs text-slate-500 uppercase">{r.color}</span>
                        </td>

                        <td className="py-3.5 px-4">
                          {r.is_active ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Active
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-500">
                              Disabled
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenGiftsModal(r)}
                              className="text-amber-800 border-amber-200 hover:bg-amber-50 text-xs flex items-center gap-1"
                            >
                              <Gift className="w-3 h-3" />
                              <span>Gifts</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenEdit(r)}
                              className="text-slate-600 hover:text-slate-900"
                              title="Edit Offer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteSegment(r)}
                              className="text-slate-400 hover:text-red-600"
                              title="Delete Offer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No rewards configured yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal: Manage Scratch Gifts for Selected Wheel Reward */}
        <Modal
          isOpen={!!selectedRewardForGifts}
          onClose={() => setSelectedRewardForGifts(null)}
          title={`Scratch Gifts for: ${selectedRewardForGifts?.label || ''}`}
        >
          <div className="space-y-4">
            <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200/80 text-xs text-amber-950 flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">What is this?</p>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  When a customer spins the wheel and lands on <strong>&quot;{selectedRewardForGifts?.label}&quot;</strong>,
                  the Store Owner on their mobile will scratch a lucky card. The prize revealed will be randomly chosen from the list below based on your configured chances!
                </p>
              </div>
            </div>

            {/* List of Scratch Gifts */}
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {giftsLoading ? (
                <div className="py-6 text-center text-xs text-slate-400">Loading scratch gifts...</div>
              ) : rewardGifts.length > 0 ? (
                rewardGifts.map((gift) => (
                  <div
                    key={gift.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between text-xs transition-colors ${
                      gift.is_active
                        ? 'bg-white border-slate-200/90 shadow-2xs'
                        : 'bg-slate-50 border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-black flex-shrink-0">
                        🎁
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 block leading-tight">
                          {gift.title}
                        </span>
                        {gift.description && (
                          <span className="text-[11px] text-slate-500 block">{gift.description}</span>
                        )}
                        <span className="text-[10px] text-slate-400 font-mono mt-0.5 block">
                          Chance Weight: {gift.weight} • Stock: {gift.stock === -1 ? 'Unlimited' : `${gift.stock} left`}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleGiftActive(gift)}
                        className={`px-2 py-1 text-[10px] font-bold rounded-lg ${
                          gift.is_active
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                        }`}
                      >
                        {gift.is_active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteGift(gift.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                        title="Delete gift"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  No gifts added yet for this offer. Add at least one gift below!
                </div>
              )}
            </div>

            {/* Add New Gift Form / Toggle */}
            {!showAddGiftForm ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAddGiftForm(true)}
                className="w-full flex items-center justify-center gap-1.5 border-dashed border-slate-300 py-3"
              >
                <Plus className="w-4 h-4 text-emerald-600" />
                <span className="font-bold text-xs">Add New Surprise Gift to this Offer</span>
              </Button>
            ) : (
              <form onSubmit={handleCreateGift} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-xs font-bold text-slate-900">Add New Surprise Gift</span>
                  <button
                    type="button"
                    onClick={() => setShowAddGiftForm(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {giftError && (
                  <div className="p-2 bg-red-50 text-red-700 rounded-lg text-xs flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>{giftError}</span>
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    Gift Name / Prize *
                  </label>
                  <input
                    type="text"
                    required
                    value={newGiftTitle}
                    onChange={(e) => setNewGiftTitle(e.target.value)}
                    placeholder="e.g. Stainless Steel Mug, Cadbury Silk, ₹50 Flat Off"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 font-semibold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Probability Weight
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={newGiftWeight}
                      onChange={(e) => setNewGiftWeight(parseInt(e.target.value) || 1)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 font-mono"
                    />
                    <span className="text-[9px] text-slate-400">Higher = higher chance</span>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Stock / Quantity
                    </label>
                    <input
                      type="number"
                      min="-1"
                      required
                      value={newGiftStock}
                      onChange={(e) => setNewGiftStock(parseInt(e.target.value) || -1)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 font-mono"
                    />
                    <span className="text-[9px] text-slate-400">-1 for unlimited</span>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    Short Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={newGiftDesc}
                    onChange={(e) => setNewGiftDesc(e.target.value)}
                    placeholder="e.g. Double wall thermal mug / Deducted on bill"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>

                <div className="flex gap-2 justify-end pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAddGiftForm(false)}
                    className="text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    isLoading={isAddingGift}
                    className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                  >
                    Save Gift
                  </Button>
                </div>
              </form>
            )}

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSelectedRewardForGifts(null)}
              >
                Done
              </Button>
            </div>
          </div>
        </Modal>

        {/* Modal: Edit Wheel Reward */}
        <Modal
          isOpen={!!editingReward}
          onClose={() => setEditingReward(null)}
          title="Edit Wheel Offer & Condition"
        >
          {editingReward && (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Offer Display Name *
                </label>
                <input
                  type="text"
                  required
                  value={editLabel}
                  onChange={(e) => setEditLabel(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Min. Shopping Requirement (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editMinBillRupees}
                    onChange={(e) => setEditMinBillRupees(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Wheel Odds Weight
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={editWeight}
                    onChange={(e) => setEditWeight(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Segment Slice Color
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value)}
                    className="w-10 h-10 rounded-xl cursor-pointer border border-slate-200 p-0.5"
                  />
                  <input
                    type="text"
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 uppercase"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="editActiveCheckbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
                <label htmlFor="editActiveCheckbox" className="text-xs font-bold text-slate-700">
                  Active (Included on Customer Wheel)
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button variant="ghost" size="sm" onClick={() => setEditingReward(null)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" isLoading={isSaving} className="bg-amber-600 hover:bg-amber-700 text-white font-bold">
                  Save Changes
                </Button>
              </div>
            </form>
          )}
        </Modal>

        {/* Modal: Add New Wheel Reward */}
        <Modal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          title="Add New Wheel Offer"
        >
          <form onSubmit={handleAddSegment} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Offer Title *
              </label>
              <input
                type="text"
                required
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="e.g. Shop ₹500+ → Mystery Gift"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Min. Bill Amount (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={newMinBillRupees}
                  onChange={(e) => setNewMinBillRupees(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Wheel Weight
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={newWeight}
                  onChange={(e) => setNewWeight(parseInt(e.target.value) || 1)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Slice Color
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  className="w-10 h-10 rounded-xl cursor-pointer border border-slate-200 p-0.5"
                />
                <input
                  type="text"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 uppercase"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="ghost" size="sm" onClick={() => setIsAddModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" isLoading={isAdding} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                Add Offer to Wheel
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
}
