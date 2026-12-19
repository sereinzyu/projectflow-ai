<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { Calendar, Plus } from '@element-plus/icons-vue'
import {
  DEMO_TODAY,
  DEPARTMENTS,
  OWNER_OPTIONS,
  PRIORITY_META,
  PROJECT_STATUS_META,
  PROJECT_STATUS_ORDER,
} from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'
import { getOwnerMeta } from '@/utils/format'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** 传入已有项目时进入编辑模式，否则为新建 */
  project: { type: Object, default: null },
})
const emit = defineEmits(['update:modelValue', 'created', 'saved'])

const store = useProjectStore()

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const CATEGORY_OPTIONS = ['智能厨电', '智能家居', '人工智能', '测试平台', '智能照明', '可穿戴', '智能中控', '其他']
const PRIORITY_OPTIONS = [
  { value: 'P0', label: 'P0 紧急' },
  { value: 'P1', label: 'P1 高' },
  { value: 'P2', label: 'P2 常规' },
]

const formRef = ref(null)
const submitting = ref(false)
const isEdit = computed(() => Boolean(props.project?.id))
const categoryOptions = computed(() => {
  if (!form.category || CATEGORY_OPTIONS.includes(form.category)) return CATEGORY_OPTIONS
  return [form.category, ...CATEGORY_OPTIONS]
})

const createInitialForm = () => ({
  name: '',
  category: '智能厨电',
  owner: '',
  department: '',
  description: '',
  startDate: DEMO_TODAY,
  endDate: '',
  progress: 0,
  status: 'planning',
  priority: 'P2',
})

const form = reactive(createInitialForm())

function validateEndDate(_rule, value, callback) {
  if (!value) {
    callback(new Error('请选择计划结束日期'))
    return
  }
  if (form.startDate && value < form.startDate) {
    callback(new Error('计划结束日期不能早于开始日期'))
    return
  }
  callback()
}

const rules = {
  name: [
    { required: true, message: '请输入项目名称', trigger: 'blur' },
    { min: 2, max: 30, message: '项目名称长度需在 2 到 30 个字符之间', trigger: 'blur' },
  ],
  owner: [{ required: true, message: '请选择项目负责人', trigger: 'change' }],
  department: [{ required: true, message: '请选择所属部门', trigger: 'change' }],
  startDate: [{ required: true, message: '请选择开始日期', trigger: 'change' }],
  endDate: [{ validator: validateEndDate, trigger: 'change' }],
  status: [{ required: true, message: '请选择项目状态', trigger: 'change' }],
  priority: [{ required: true, message: '请选择项目优先级', trigger: 'change' }],
  description: [
    { required: true, message: '请填写项目描述', trigger: 'blur' },
    { min: 5, max: 200, message: '项目描述长度需在 5 到 200 个字符之间', trigger: 'blur' },
  ],
}

const today = new Date(DEMO_TODAY)

function disabledEndDate(date) {
  const current = new Date(date)
  current.setHours(0, 0, 0, 0)
  const start = form.startDate ? new Date(form.startDate) : today
  start.setHours(0, 0, 0, 0)
  return current.getTime() < start.getTime()
}

function handleOwnerChange(name) {
  const meta = getOwnerMeta(name)
  if (meta.department) form.department = meta.department
}

function handleStatusChange(status) {
  if (status === 'completed') form.progress = 100
}

function resetForm() {
  if (isEdit.value) {
    const p = props.project
    Object.assign(form, {
      name: p.name || '',
      category: p.category || '其他',
      owner: p.owner || '',
      department: p.department || '',
      description: p.description || '',
      startDate: p.startDate || DEMO_TODAY,
      endDate: p.endDate || '',
      progress: Number(p.progress) || 0,
      status: p.status || 'planning',
      priority: p.priority || 'P2',
    })
  } else {
    Object.assign(form, createInitialForm())
  }
  nextTick(() => formRef.value?.clearValidate())
}

watch(
  () => [props.modelValue, props.project],
  ([open]) => {
    if (open) resetForm()
  },
)

function handleClose() {
  if (submitting.value) return
  visible.value = false
}

function handleSubmit() {
  if (!formRef.value || submitting.value) return
  formRef.value.validate((valid) => {
    if (!valid) return
    submitting.value = true
    window.setTimeout(() => {
      let project = null
      if (isEdit.value) {
        project = store.updateProject(props.project.id, { ...form })
      } else {
        project = store.addProject({ ...form })
      }
      submitting.value = false
      visible.value = false
      if (!project) {
        ElMessage({ type: 'error', message: '未找到要更新的项目，可能已被删除', duration: 2600 })
        return
      }
      if (isEdit.value) {
        emit('saved', project)
        ElMessage({
          type: 'success',
          message: `「${project.name}」已更新并保存到当前浏览器`,
          duration: 2600,
          showClose: true,
        })
      } else {
        emit('created', project)
        ElMessage({
          type: 'success',
          message: `「${project.name}」已创建并保存到当前浏览器`,
          duration: 2600,
          showClose: true,
        })
      }
    }, 220)
  })
}
</script>

<template>
  <el-dialog
    v-model="visible"
    width="680px"
    top="5vh"
    :close-on-click-modal="false"
    :close-on-press-escape="!submitting"
    :show-close="!submitting"
    append-to-body
    @closed="resetForm"
  >
    <template #header>
      <div class="pf-dlg-head">
        <span class="pf-dlg-head__icon">
          <el-icon><Plus /></el-icon>
        </span>
        <div>
          <h3 class="pf-dlg-head__title">{{ isEdit ? '编辑项目' : '新建项目' }}</h3>
          <p class="pf-dlg-head__desc">
            {{
              isEdit
                ? `项目编号 ${project.id} · 修改已有关联数据，保存后同步到总览统计`
                : '项目编号自动生成，创建后会同步进入项目总览与本地数据'
            }}
          </p>
        </div>
      </div>
    </template>

    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
      class="pf-form"
      @submit.prevent="handleSubmit"
    >
      <div class="form-grid">
        <el-form-item label="项目名称" prop="name" class="span-2">
          <el-input
            v-model="form.name"
            maxlength="30"
            show-word-limit
            placeholder="例如：智能咖啡机研发项目"
            autocomplete="off"
            clearable
          />
        </el-form-item>

        <el-form-item label="项目类型（选填）" prop="category">
          <el-select v-model="form.category" placeholder="请选择项目类型" filterable allow-create default-first-option>
            <el-option v-for="item in categoryOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </el-form-item>

        <el-form-item label="项目负责人" prop="owner">
          <el-select v-model="form.owner" placeholder="请选择项目负责人" clearable @change="handleOwnerChange">
            <el-option
              v-for="person in OWNER_OPTIONS"
              :key="person.name"
              :label="`${person.name} · ${person.role}`"
              :value="person.name"
            >
              <span class="owner-option">
                <i :style="{ background: person.bg, color: person.color }">{{ person.name.slice(-1) }}</i>
                <span>{{ person.name }}</span>
                <small>{{ person.role }}</small>
              </span>
            </el-option>
          </el-select>
        </el-form-item>

        <el-form-item label="所属部门" prop="department">
          <el-select v-model="form.department" placeholder="请选择所属部门">
            <el-option v-for="dept in DEPARTMENTS" :key="dept" :label="dept" :value="dept" />
          </el-select>
        </el-form-item>

        <el-form-item label="项目优先级" prop="priority">
          <div class="priority-options" role="radiogroup" aria-label="项目优先级">
            <button
              v-for="option in PRIORITY_OPTIONS"
              :key="option.value"
              type="button"
              role="radio"
              class="priority-option"
              :class="{ 'is-active': form.priority === option.value }"
              :aria-checked="form.priority === option.value"
              @click="form.priority = option.value"
            >
              <i :style="{ background: PRIORITY_META[option.value].color }"></i>
              {{ option.label }}
            </button>
          </div>
        </el-form-item>

        <el-form-item label="开始日期" prop="startDate">
          <el-date-picker
            v-model="form.startDate"
            type="date"
            value-format="YYYY-MM-DD"
            format="YYYY年MM月DD日"
            placeholder="请选择开始日期"
            :prefix-icon="Calendar"
            :disabled-date="(date) => date.getTime() > (form.endDate ? new Date(form.endDate).getTime() : Infinity)"
          />
        </el-form-item>

        <el-form-item label="计划结束日期" prop="endDate">
          <el-date-picker
            v-model="form.endDate"
            type="date"
            value-format="YYYY-MM-DD"
            format="YYYY年MM月DD日"
            placeholder="请选择计划结束日期"
            :disabled-date="disabledEndDate"
            :prefix-icon="Calendar"
          />
        </el-form-item>

        <el-form-item label="项目状态" prop="status">
          <el-select v-model="form.status" placeholder="请选择项目状态" @change="handleStatusChange">
            <el-option
              v-for="key in PROJECT_STATUS_ORDER"
              :key="key"
              :label="PROJECT_STATUS_META[key].label"
              :value="key"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="项目进度（%）" prop="progress">
          <el-input-number
            v-model="form.progress"
            :min="0"
            :max="100"
            :step="5"
            controls-position="right"
            :disabled="form.status === 'completed'"
          />
        </el-form-item>

        <el-form-item label="项目描述" prop="description" class="span-2">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="3"
            maxlength="200"
            show-word-limit
            resize="none"
            placeholder="简要说明项目背景、目标与范围，便于团队快速了解"
          />
        </el-form-item>
      </div>
    </el-form>

    <template #footer>
      <div class="pf-dlg-footer">
        <span class="pf-dlg-footer__tip">数据保存在当前浏览器本地，可在账号菜单恢复初始演示数据</span>
        <div class="pf-dlg-footer__actions">
          <el-button :disabled="submitting" @click="handleClose">取消</el-button>
          <el-button type="primary" :loading="submitting" @click="handleSubmit">
            {{ submitting ? '保存中…' : isEdit ? '保存修改' : '创建项目' }}
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.owner-option {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.owner-option i {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  font-size: 11px;
  font-style: normal;
  font-weight: 700;
}

.owner-option small {
  margin-left: auto;
  font-size: 11px;
  color: var(--pf-muted);
}

.priority-options {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.priority-option {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 6px;
  border: 1px solid #dfe5ef;
  border-radius: 10px;
  background: #ffffff;
  color: var(--pf-ink-2);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  transition:
    border-color 0.18s ease,
    background-color 0.18s ease,
    color 0.18s ease,
    box-shadow 0.18s ease;
}

.priority-option i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
}

.priority-option:hover {
  border-color: #c4d1e8;
  background: #f9fbff;
}

.priority-option.is-active {
  border-color: var(--pf-primary);
  background: var(--pf-primary-soft);
  color: var(--pf-primary-700);
  box-shadow: 0 0 0 2px rgba(47, 107, 255, 0.1);
}
</style>
