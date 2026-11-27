import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import type { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { saveTask, getAllTasks } from '../storage/taskStorage';
import { notificationsSupported } from '../notifications/notificationHelper';
import { darkAlert } from '@/components/DarkAlert';

type Category =
  | 'health'
  | 'work'
  | 'shopping'
  | 'personal'
  | 'habits'
  | 'future';

type Priority = 'high' | 'medium' | 'low';
type RepeatType = 'once' | 'daily';

const DEFAULT_LEAD_TIME_MS = 15 * 60 * 1000;

const CATEGORIES: {
  id: Category;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'personal', label: 'Personal', icon: 'person-outline' },
  { id: 'work', label: 'Work', icon: 'briefcase-outline' },
  { id: 'health', label: 'Health', icon: 'fitness-outline' },
  { id: 'shopping', label: 'Shopping', icon: 'cart-outline' },
  { id: 'habits', label: 'Habits', icon: 'repeat-outline' },
  { id: 'future', label: 'Future', icon: 'telescope-outline' },
];

const PRIORITIES: {
  id: Priority;
  label: string;
  dot: string;
}[] = [
  { id: 'high', label: 'High', dot: '#EF4444' },
  { id: 'medium', label: 'Medium', dot: '#EAB308' },
  { id: 'low', label: 'Low', dot: '#22C55E' },
];

const REPEAT_OPTIONS: { id: RepeatType; label: string }[] = [
  { id: 'once', label: 'Once' },
  { id: 'daily', label: 'Daily' },
];

export default function AddTaskScreen() {
  const { taskId } = useLocalSearchParams<{ taskId?: string }>();
  const isEditing = Boolean(taskId);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category>('personal');
  const [priority, setPriority] = useState<Priority>('medium');
  const [repeatType, setRepeatType] = useState<RepeatType>('once');
  const [reminderTime, setReminderTime] = useState<Date>(
    () => new Date(Date.now() + DEFAULT_LEAD_TIME_MS)
  );
  const [initialReminderIso, setInitialReminderIso] = useState<string | null>(
    null
  );

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  const minDate = useMemo(() => new Date(), []);

  useEffect(() => {
    if (!taskId) return;
    let cancelled = false;

    const loadTask = async () => {
      try {
        const all = await getAllTasks();
        const existing = all.find(t => t.id === taskId);
        if (!existing || cancelled) return;

        const parsedDate = new Date(existing.reminderTime);
        const validDate = Number.isNaN(parsedDate.getTime())
          ? new Date(Date.now() + DEFAULT_LEAD_TIME_MS)
          : parsedDate;

        setTitle(existing.title);
        setDescription(existing.description || '');
        setCategory(existing.category);
        setPriority(existing.priority);
        setRepeatType(existing.repeatType);
        setReminderTime(validDate);
        setInitialReminderIso(validDate.toISOString());
      } catch (error) {
        console.error('Failed to load task:', error);
      }
    };

    void loadTask();
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  const handleSave = async () => {
    if (saving) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      darkAlert('Missing title', 'Please enter a task title.');
      return;
    }

    const currentIso = reminderTime.toISOString();
    const reminderChanged = !isEditing || currentIso !== initialReminderIso;

    if (
      repeatType === 'once' &&
      reminderChanged &&
      reminderTime.getTime() <= Date.now()
    ) {
      darkAlert(
        'Invalid reminder time',
        'For a one-time task, please choose a future date and time.'
      );
      return;
    }

    setSaving(true);

    try {
      const saved = await saveTask({
        ...(taskId ? { id: taskId } : {}),
        title: trimmedTitle,
        description: description.trim(),
        category,
        priority,
        repeatType,
        reminderTime: currentIso,
      });

      if (!saved) {
        darkAlert('Error', 'Task could not be saved.');
        setSaving(false);
        return;
      }

      router.back();
    } catch (error) {
      console.error('Could not save task:', error);
      darkAlert('Error', 'Task could not be saved. Please try again.');
      setSaving(false);
    }
  };

  const handleDateChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date
  ) => {
    setShowDatePicker(false);
    if (event.type !== 'set' || !selectedDate) return;

    setReminderTime(prev => {
      const next = new Date(prev);
      next.setFullYear(
        selectedDate.getFullYear(),
        selectedDate.getMonth(),
        selectedDate.getDate()
      );
      return next;
    });
  };

  const handleTimeChange = (
    event: DateTimePickerEvent,
    selectedTime?: Date
  ) => {
    setShowTimePicker(false);
    if (event.type !== 'set' || !selectedTime) return;

    setReminderTime(prev => {
      const next = new Date(prev);
      next.setHours(
        selectedTime.getHours(),
        selectedTime.getMinutes(),
        0,
        0
      );
      return next;
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Title & Description */}
        <View style={styles.card}>
          <Text style={styles.label}>Task Title</Text>
          <TextInput
            style={styles.input}
            placeholder="What do you need to do?"
            placeholderTextColor="#64748B"
            value={title}
            onChangeText={setTitle}
            maxLength={80}
            returnKeyType="next"
          />

          <Text style={[styles.label, styles.descriptionLabel]}>
            Description (optional)
          </Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Add details, links, or notes..."
            placeholderTextColor="#64748B"
            value={description}
            onChangeText={setDescription}
            maxLength={500}
            multiline
            numberOfLines={3}
          />
        </View>

        {/* Priority */}
        <View style={styles.card}>
          <Text style={styles.label}>Priority</Text>
          <View style={styles.priorityRow}>
            {PRIORITIES.map(p => {
              const isSelected = priority === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  style={[
                    styles.priorityBtn,
                    isSelected && {
                      borderColor: p.dot,
                      backgroundColor: 'rgba(255,255,255,0.06)',
                    },
                  ]}
                  onPress={() => setPriority(p.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <View
                    style={[styles.priorityDot, { backgroundColor: p.dot }]}
                  />
                  <Text
                    style={[
                      styles.priorityBtnText,
                      { color: isSelected ? '#FFFFFF' : '#8E95A5' },
                    ]}
                  >
                    {p.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Schedule & Reminder */}
        <View style={styles.card}>
          <Text style={styles.label}>Schedule & Reminder</Text>

          <View style={styles.segmentedControl}>
            {REPEAT_OPTIONS.map(option => {
              const isSelected = repeatType === option.id;
              return (
                <TouchableOpacity
                  key={option.id}
                  style={[
                    styles.segmentButton,
                    isSelected && styles.selectedSegmentButton,
                  ]}
                  onPress={() => setRepeatType(option.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      isSelected && styles.selectedSegmentText,
                    ]}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.dateTimeRow}>
            {repeatType === 'once' && (
              <TouchableOpacity
                style={styles.pickerBtn}
                onPress={() => setShowDatePicker(true)}
                accessibilityRole="button"
              >
                <Ionicons
                  name="calendar-outline"
                  size={16}
                  color="#3B82F6"
                  style={styles.pickerIcon}
                />
                <Text style={styles.pickerBtnText}>
                  {reminderTime.toLocaleDateString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.pickerBtn}
              onPress={() => setShowTimePicker(true)}
              accessibilityRole="button"
            >
              <Ionicons
                name="time-outline"
                size={16}
                color="#3B82F6"
                style={styles.pickerIcon}
              />
              <Text style={styles.pickerBtnText}>
                {reminderTime.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            </TouchableOpacity>
          </View>

          {!notificationsSupported && (
            <Text style={styles.notice}>
              Note: Alarms only fire in installed builds, not in Expo Go.
            </Text>
          )}
        </View>

        {/* Category */}
        <View style={styles.card}>
          <Text style={styles.label}>Category</Text>
          <View style={styles.categoryGrid}>
            {CATEGORIES.map(cat => {
              const isSelected = category === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryChip,
                    isSelected && styles.categoryChipSelected,
                  ]}
                  onPress={() => setCategory(cat.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Ionicons
                    name={cat.icon}
                    size={15}
                    color={isSelected ? '#3B82F6' : '#8E95A5'}
                    style={styles.categoryIcon}
                  />
                  <Text
                    style={[
                      styles.categoryChipText,
                      isSelected && styles.categoryChipTextSelected,
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Native Date & Time Pickers */}
        {showDatePicker && (
          <DateTimePicker
            value={reminderTime}
            mode="date"
            display="default"
            minimumDate={minDate}
            onChange={handleDateChange}
          />
        )}

        {showTimePicker && (
          <DateTimePicker
            value={reminderTime}
            mode="time"
            display="default"
            onChange={handleTimeChange}
          />
        )}

        {/* Actions */}
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.disabledButton]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Ionicons
            name="checkmark-circle"
            size={20}
            color="#FFFFFF"
            style={styles.saveIcon}
          />
          <Text style={styles.saveButtonText}>
            {saving ? 'Saving...' : isEditing ? 'Update Task' : 'Create Task'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => router.back()}
          disabled={saving}
          accessibilityRole="button"
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#12151C',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1E2430',
    padding: 16,
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E95A5',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  descriptionLabel: {
    marginTop: 16,
  },
  input: {
    backgroundColor: '#161922',
    color: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#242A38',
  },
  textArea: {
    height: 84,
    textAlignVertical: 'top',
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 10,
  },
  priorityBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#242A38',
    borderRadius: 12,
    paddingVertical: 12,
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  priorityBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#161922',
    borderRadius: 12,
    padding: 4,
    marginBottom: 12,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 9,
  },
  selectedSegmentButton: {
    backgroundColor: '#16233B',
  },
  segmentText: {
    color: '#8E95A5',
    fontSize: 13,
    fontWeight: '500',
  },
  selectedSegmentText: {
    color: '#3B82F6',
    fontWeight: '700',
  },
  dateTimeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  pickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#242A38',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  pickerIcon: {
    marginRight: 8,
  },
  pickerBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  notice: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 10,
    lineHeight: 18,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161922',
    borderWidth: 1,
    borderColor: '#242A38',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  categoryChipSelected: {
    borderColor: '#3B82F6',
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
  },
  categoryIcon: {
    marginRight: 6,
  },
  categoryChipText: {
    color: '#8E95A5',
    fontSize: 13,
    fontWeight: '500',
  },
  categoryChipTextSelected: {
    color: '#3B82F6',
    fontWeight: '700',
  },
  saveButton: {
    backgroundColor: '#3B82F6',
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveIcon: {
    marginRight: 8,
  },
  disabledButton: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  cancelButton: {
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#12151C',
    borderWidth: 1,
    borderColor: '#1E2430',
  },
  cancelButtonText: {
    color: '#8E95A5',
    fontSize: 14,
    fontWeight: '600',
  },
});
