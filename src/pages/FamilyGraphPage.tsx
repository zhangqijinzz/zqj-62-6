import { useState, useRef, useMemo, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Plus,
  Trash2,
  Edit3,
  Save,
  X,
  ZoomIn,
  ZoomOut,
  Move,
  Download,
  Users,
  MapPin,
  Calendar,
  AlertCircle,
  UserPlus,
  CheckCircle2,
} from 'lucide-react'
import PageWrapper from '@/components/PageWrapper'
import Tape from '@/components/Tape'
import { useAppStore } from '@/store/useAppStore'
import type { FamilyMember, MovingRecord } from '@/types'

const COLOR_PALETTE = [
  '#FF6B35',
  '#FF85A1',
  '#00C9A7',
  '#845EC2',
  '#F9A826',
  '#0081CF',
  '#D65DB1',
  '#2C73D2',
  '#FF9671',
  '#296073',
]

const EMOJI_OPTIONS = ['👩', '👨', '👧', '👦', '👵', '👴', '🧑', '👶', '🧓', '🧔']

interface MemberFormData {
  name: string
  relation: string
  color: string
  emoji: string
}

export default function FamilyGraphPage() {
  const {
    familyMembers,
    movingRecords,
    addFamilyMember,
    updateFamilyMember,
    removeFamilyMember,
    assignRecordToMember,
    batchAssignRecordsToMember,
  } = useAppStore()

  const [showMemberModal, setShowMemberModal] = useState(false)
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null)
  const [memberForm, setMemberForm] = useState<MemberFormData>({
    name: '',
    relation: '本人',
    color: COLOR_PALETTE[0],
    emoji: EMOJI_OPTIONS[6],
  })

  const [showAssignModal, setShowAssignModal] = useState(false)
  const [assignTargetMember, setAssignTargetMember] = useState<string | null>(null)
  const [selectedUnassigned, setSelectedUnassigned] = useState<Set<string>>(new Set())

  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const graphContainerRef = useRef<HTMLDivElement>(null)
  const graphExportRef = useRef<HTMLDivElement>(null)

  const [showCompatibilityTip, setShowCompatibilityTip] = useState(true)
  const [selectedRecord, setSelectedRecord] = useState<MovingRecord | null>(null)
  const [showRecordAssign, setShowRecordAssign] = useState(false)
  const [assignRecordId, setAssignRecordId] = useState<string | null>(null)

  const unassignedRecords = useMemo(
    () => movingRecords.filter((r) => !r.memberId),
    [movingRecords],
  )

  const sortedRecords = useMemo(
    () => [...movingRecords].sort((a, b) => a.moveDate.localeCompare(b.moveDate)),
    [movingRecords],
  )

  const dateRange = useMemo(() => {
    if (sortedRecords.length === 0) return { min: Date.now(), max: Date.now() }
    const dates = sortedRecords.map((r) => new Date(r.moveDate).getTime())
    const min = Math.min(...dates)
    const max = Math.max(...dates)
    return { min, max }
  }, [sortedRecords])

  const openAddMember = () => {
    setEditingMember(null)
    setMemberForm({
      name: '',
      relation: '兄弟姐妹',
      color: COLOR_PALETTE[familyMembers.length % COLOR_PALETTE.length],
      emoji: EMOJI_OPTIONS[Math.floor(Math.random() * EMOJI_OPTIONS.length)],
    })
    setShowMemberModal(true)
  }

  const openEditMember = (member: FamilyMember) => {
    setEditingMember(member)
    setMemberForm({
      name: member.name,
      relation: member.relation,
      color: member.color,
      emoji: member.emoji,
    })
    setShowMemberModal(true)
  }

  const handleSaveMember = () => {
    if (!memberForm.name.trim()) return
    if (editingMember) {
      updateFamilyMember(editingMember.id, memberForm)
    } else {
      const newMember: FamilyMember = {
        id: `member-${Date.now()}`,
        ...memberForm,
        createdAt: Date.now(),
      }
      addFamilyMember(newMember)
    }
    setShowMemberModal(false)
  }

  const handleRemoveMember = (member: FamilyMember) => {
    const memberRecords = movingRecords.filter((r) => r.memberId === member.id)
    if (memberRecords.length > 0) {
      if (
        !window.confirm(
          `删除「${member.name}」后，其关联的 ${memberRecords.length} 条搬家记录将变为「未归属」状态，记录本身不会丢失。确定删除吗？`,
        )
      ) {
        return
      }
    } else {
      if (!window.confirm(`确定删除「${member.name}」吗？`)) return
    }
    removeFamilyMember(member.id)
  }

  const openBatchAssign = (memberId: string) => {
    setAssignTargetMember(memberId)
    setSelectedUnassigned(new Set())
    setShowAssignModal(true)
  }

  const handleBatchAssign = () => {
    if (!assignTargetMember || selectedUnassigned.size === 0) return
    batchAssignRecordsToMember([...selectedUnassigned], assignTargetMember)
    setShowAssignModal(false)
    setSelectedUnassigned(new Set())
    setAssignTargetMember(null)
  }

  const handleSingleAssign = (recordId: string, memberId: string | null) => {
    assignRecordToMember(recordId, memberId)
    setShowRecordAssign(false)
    setAssignRecordId(null)
  }

  const getPositionX = (dateStr: string) => {
    if (dateRange.min === dateRange.max) return 50
    const t = new Date(dateStr).getTime()
    const pct = ((t - dateRange.min) / (dateRange.max - dateRange.min)) * 100
    return Math.max(5, Math.min(95, pct))
  }

  const handleZoom = (delta: number) => {
    setScale((prev) => Math.max(0.5, Math.min(2, prev + delta)))
  }

  const handleResetView = () => {
    setScale(1)
    setOffset({ x: 0, y: 0 })
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return
    setIsDragging(true)
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return
    setOffset({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y })
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  const handleWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    handleZoom(e.deltaY > 0 ? -0.1 : 0.1)
  }

  const handleExportImage = useCallback(async () => {
    if (!graphExportRef.current) return
    const node = graphExportRef.current
    const exportScale = 2
    const padding = 40

    const rect = node.getBoundingClientRect()
    const width = Math.ceil(rect.width + padding * 2)
    const height = Math.ceil(rect.height + padding * 2)

    const clone = node.cloneNode(true) as HTMLElement
    clone.style.transform = 'none'
    clone.style.position = 'absolute'
    clone.style.left = `${padding}px`
    clone.style.top = `${padding}px`
    clone.style.width = `${rect.width}px`
    clone.style.height = `${rect.height}px`

    const wrapper = document.createElement('div')
    wrapper.style.position = 'absolute'
    wrapper.style.left = '-9999px'
    wrapper.style.top = '0'
    wrapper.style.width = `${width}px`
    wrapper.style.height = `${height}px`
    wrapper.style.background = '#F4E4C1'
    wrapper.appendChild(clone)
    document.body.appendChild(wrapper)

    const styles = Array.from(document.styleSheets)
      .map((ss) => {
        try {
          return Array.from(ss.cssRules).map((r) => r.cssText).join('\n')
        } catch {
          return ''
        }
      })
      .join('\n')

    const svgString = `
      <svg xmlns="http://www.w3.org/2000/svg" width="${width * exportScale}" height="${height * exportScale}">
        <foreignObject width="${width}" height="${height}" transform="scale(${exportScale})">
          <div xmlns="http://www.w3.org/1999/xhtml">
            <style>${styles}</style>
            ${wrapper.outerHTML}
          </div>
        </foreignObject>
      </svg>
    `

    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = width * exportScale
      canvas.height = height * exportScale
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#F4E4C1'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0)
        canvas.toBlob((canvasBlob) => {
          if (canvasBlob) {
            const a = document.createElement('a')
            a.href = URL.createObjectURL(canvasBlob)
            a.download = `家庭迁移图谱-${new Date().toISOString().split('T')[0]}.png`
            a.click()
          }
        }, 'image/png')
      }
      URL.revokeObjectURL(url)
      document.body.removeChild(wrapper)
    }
    img.src = url
  }, [])

  useEffect(() => {
    const onMouseUp = () => setIsDragging(false)
    window.addEventListener('mouseup', onMouseUp)
    return () => window.removeEventListener('mouseup', onMouseUp)
  }, [])

  const allMembersWithUnassigned = [
    ...familyMembers,
    {
      id: '__unassigned__',
      name: '未归属',
      relation: '待分配',
      color: '#9CA3AF',
      emoji: '❓',
      createdAt: 0,
    },
  ]

  return (
    <PageWrapper>
      <div className="flex items-center justify-between mb-6">
        <Link
          to="/packing/timeline"
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border-3 border-ink-black font-bold text-ink-black"
          style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
        >
          <ArrowLeft size={18} />
          返回时间线
        </Link>
        <h1 className="handwritten text-3xl md:text-4xl text-ink-black flex items-center gap-2">
          <Users size={28} />
          家庭迁移图谱
        </h1>
        <div className="flex items-center gap-2">
          <motion.button
            className="inline-flex items-center gap-2 px-3 py-2 bg-white border-3 border-ink-black font-bold text-ink-black"
            style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
            onClick={() => handleZoom(-0.1)}
            whileTap={{ scale: 0.95 }}
            title="缩小"
          >
            <ZoomOut size={16} />
          </motion.button>
          <motion.button
            className="inline-flex items-center gap-2 px-3 py-2 bg-white border-3 border-ink-black font-bold text-ink-black"
            style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
            onClick={() => handleZoom(0.1)}
            whileTap={{ scale: 0.95 }}
            title="放大"
          >
            <ZoomIn size={16} />
          </motion.button>
          <motion.button
            className="inline-flex items-center gap-2 px-3 py-2 bg-white border-3 border-ink-black font-bold text-ink-black"
            style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
            onClick={handleResetView}
            whileTap={{ scale: 0.95 }}
            title="重置视图"
          >
            <Move size={16} />
          </motion.button>
          <motion.button
            className="inline-flex items-center gap-2 px-3 py-2 bg-electric-teal text-white border-3 border-ink-black font-bold"
            style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
            onClick={handleExportImage}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            title="导出长图"
          >
            <Download size={16} />
            导出
          </motion.button>
        </div>
      </div>

      <AnimatePresence>
        {showCompatibilityTip && unassignedRecords.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="relative bg-neon-orange/15 border-3 border-neon-orange p-4 mb-6"
            style={{ boxShadow: '3px 3px 0 #FF6B35' }}
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="text-neon-orange flex-shrink-0 mt-0.5" size={22} />
              <div className="flex-1">
                <h4 className="font-bold text-ink-black mb-1">
                  发现 {unassignedRecords.length} 条未归属的搬家记录
                </h4>
                <p className="text-sm text-ink-black/70 mb-2">
                  旧版记录未关联家庭成员，您可以：
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-neon-orange text-white text-sm font-bold border-2 border-ink-black"
                    style={{ boxShadow: '2px 2px 0 #1A1A1A' }}
                    onClick={openAddMember}
                  >
                    <UserPlus size={14} />
                    先添加家庭成员
                  </button>
                  {familyMembers.length > 0 && (
                    <button
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-electric-teal text-white text-sm font-bold border-2 border-ink-black"
                      style={{ boxShadow: '2px 2px 0 #1A1A1A' }}
                      onClick={() => {
                        setAssignTargetMember(familyMembers[0].id)
                        setSelectedUnassigned(new Set())
                        setShowAssignModal(true)
                      }}
                    >
                      <CheckCircle2 size={14} />
                      批量归属记录
                    </button>
                  )}
                </div>
              </div>
              <button
                className="p-1 text-ink-black/50 hover:text-ink-black"
                onClick={() => setShowCompatibilityTip(false)}
              >
                <X size={18} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <div className="relative bg-white sticker-border p-5">
            <Tape color="pink" rotate={-3} width={60} className="top-0 left-4" />
            <div className="pt-2">
              <div className="flex items-center justify-between mb-4">
                <h3 className="handwritten text-xl text-ink-black">家庭成员</h3>
                <motion.button
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-neon-orange text-white text-sm font-bold border-2 border-ink-black"
                  style={{ boxShadow: '2px 2px 0 #1A1A1A' }}
                  onClick={openAddMember}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                >
                  <Plus size={14} />
                  添加
                </motion.button>
              </div>

              {familyMembers.length === 0 ? (
                <div className="text-center py-6 text-ink-black/50 text-sm">
                  <Users size={32} className="mx-auto mb-2 opacity-40" />
                  还没有家庭成员
                  <br />
                  点击「添加」开始创建
                </div>
              ) : (
                <div className="space-y-2">
                  {familyMembers.map((member) => {
                    const count = movingRecords.filter((r) => r.memberId === member.id).length
                    return (
                      <div
                        key={member.id}
                        className="group relative border-2 border-ink-black p-3 hover:bg-wall-cream/50 transition-colors"
                        style={{ backgroundColor: `${member.color}15` }}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-full border-2 border-ink-black flex items-center justify-center text-xl flex-shrink-0"
                            style={{ backgroundColor: member.color }}
                          >
                            {member.emoji}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-ink-black truncate">
                              {member.name}
                            </div>
                            <div className="text-xs text-ink-black/60">
                              {member.relation} · {count} 条记录
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            className="p-1 text-xs text-electric-teal hover:bg-electric-teal/10"
                            onClick={() => openEditMember(member)}
                            title="编辑"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            className="p-1 text-xs text-neon-pink hover:bg-neon-pink/10"
                            onClick={() => openBatchAssign(member.id)}
                            title="分配记录"
                          >
                            <UserPlus size={14} />
                          </button>
                          <button
                            className="p-1 text-xs text-red-500 hover:bg-red-500/10 ml-auto"
                            onClick={() => handleRemoveMember(member)}
                            title="删除"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {unassignedRecords.length > 0 && (
                <div
                  className="mt-4 p-3 border-2 border-dashed border-ink-black/40 bg-gray-100"
                >
                  <div className="flex items-center gap-2 text-sm text-ink-black/60">
                    <span className="text-lg">❓</span>
                    <div>
                      <div className="font-bold text-ink-black">未归属</div>
                      <div className="text-xs">{unassignedRecords.length} 条记录待分配</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="relative bg-wall-cream sticker-border p-4 text-xs text-ink-black/60">
            <Tape color="yellow" rotate={2} width={50} className="top-0 right-4" />
            <div className="pt-1 space-y-1">
              <p>💡 操作提示：</p>
              <p>• 拖拽图谱空白区域可平移</p>
              <p>• Ctrl/⌘ + 滚轮可缩放</p>
              <p>• 点击记录节点可修改归属</p>
              <p>• 点击「导出」保存为长图</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3">
          <div
            ref={graphContainerRef}
            className="relative bg-white sticker-border overflow-hidden"
            style={{ height: '600px', cursor: isDragging ? 'grabbing' : 'grab' }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onWheel={handleWheel}
          >
            <motion.div
              ref={graphExportRef}
              className="absolute origin-top-left"
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
                width: '2000px',
                height: familyMembers.length > 0 ? `${familyMembers.length * 130 + 200}px` : '400px',
                background:
                  'repeating-linear-gradient(0deg, transparent, transparent 30px, rgba(139,90,43,0.05) 30px, rgba(139,90,43,0.05) 31px), repeating-linear-gradient(90deg, transparent, transparent 30px, rgba(139,90,43,0.05) 30px, rgba(139,90,43,0.05) 31px)',
              }}
            >
              {movingRecords.length === 0 ? (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <div className="text-6xl mb-4">🏚️</div>
                    <h3 className="handwritten text-2xl text-ink-black mb-2">
                      还没有搬家记录
                    </h3>
                    <p className="text-ink-black/60">
                      去打包游戏，记录你的第一次搬家吧！
                    </p>
                    <Link
                      to="/packing"
                      className="inline-flex items-center gap-2 mt-4 px-4 py-2 bg-neon-orange text-white font-bold border-3 border-ink-black"
                      style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
                    >
                      去打包
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  <svg
                    className="absolute top-0 left-0 w-full h-full pointer-events-none"
                    style={{ zIndex: 0 }}
                  >
                    {allMembersWithUnassigned.map((member, rowIdx) => {
                      const y = rowIdx * 130 + 100
                      return (
                        <line
                          key={`line-${member.id}`}
                          x1="5%"
                          y1={y}
                          x2="95%"
                          y2={y}
                          stroke={member.color}
                          strokeWidth="3"
                          strokeDasharray={member.id === '__unassigned__' ? '8 6' : '0'}
                          opacity="0.4"
                        />
                      )
                    })}
                    {sortedRecords.map((record) => {
                      const x = `${getPositionX(record.moveDate)}%`
                      const memberId = record.memberId || '__unassigned__'
                      const rowIdx = allMembersWithUnassigned.findIndex(
                        (m) => m.id === memberId,
                      )
                      if (rowIdx === -1) return null
                      const y = rowIdx * 130 + 100
                      const member = allMembersWithUnassigned[rowIdx]
                      return (
                        <line
                          key={`connector-${record.id}`}
                          x1={x}
                          y1="50"
                          x2={x}
                          y2={y}
                          stroke={member.color}
                          strokeWidth="2"
                          strokeDasharray="4 4"
                          opacity="0.3"
                        />
                      )
                    })}
                  </svg>

                  <div className="absolute top-0 left-0 w-full h-16 border-b-2 border-dashed border-earth-brown/30 flex items-end justify-between px-[5%] pb-2">
                    <div className="flex items-center gap-2 text-xs text-ink-black/50">
                      <Calendar size={12} />
                      {sortedRecords.length > 0 && sortedRecords[0].moveDate}
                    </div>
                    <div className="handwritten text-lg text-ink-black">
                      🕰️ 时间轴
                    </div>
                    <div className="flex items-center gap-2 text-xs text-ink-black/50">
                      {sortedRecords.length > 0 &&
                        sortedRecords[sortedRecords.length - 1].moveDate}
                      <Calendar size={12} />
                    </div>
                  </div>

                  {allMembersWithUnassigned.map((member, rowIdx) => {
                    const y = rowIdx * 130 + 100
                    const memberRecords = sortedRecords.filter(
                      (r) => (r.memberId || '__unassigned__') === member.id,
                    )
                    return (
                      <div key={`row-${member.id}`} className="relative">
                        <div
                          className="absolute left-2 flex items-center gap-2"
                          style={{ top: y - 24 }}
                        >
                          <div
                            className="w-9 h-9 rounded-full border-2 border-ink-black flex items-center justify-center text-base"
                            style={{ backgroundColor: member.color }}
                          >
                            {member.emoji}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-ink-black leading-tight">
                              {member.name}
                            </div>
                            <div className="text-[10px] text-ink-black/50 leading-tight">
                              {member.relation}
                            </div>
                          </div>
                        </div>

                        {memberRecords.map((record) => {
                          const x = getPositionX(record.moveDate)
                          return (
                            <motion.div
                              key={record.id}
                              className="absolute cursor-pointer"
                              style={{
                                left: `${x}%`,
                                top: y - 22,
                                transform: 'translateX(-50%)',
                                zIndex: 10,
                              }}
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              whileHover={{ scale: 1.1 }}
                              onClick={(e) => {
                                e.stopPropagation()
                                setSelectedRecord(record)
                                setAssignRecordId(record.id)
                                setShowRecordAssign(true)
                              }}
                            >
                              <div
                                className="relative px-3 py-2 border-3 border-ink-black bg-white min-w-[140px] max-w-[180px]"
                                style={{
                                  boxShadow: '3px 3px 0 #1A1A1A',
                                  borderColor: member.color,
                                }}
                              >
                                <div
                                  className="absolute -top-2 left-2 px-2 py-0.5 text-[10px] font-bold text-white border-2 border-ink-black"
                                  style={{ backgroundColor: member.color }}
                                >
                                  {record.moveDate}
                                </div>
                                <div className="pt-2">
                                  <div className="flex items-center gap-1 text-xs font-bold text-ink-black mb-1">
                                    <MapPin size={12} className="text-neon-pink" />
                                    <span className="truncate">{record.fromAddress}</span>
                                    <span className="text-ink-black/30">→</span>
                                    <span className="truncate">{record.toAddress}</span>
                                  </div>
                                  <p className="text-[10px] text-ink-black/60 truncate">
                                    {record.description}
                                  </p>
                                  <div className="text-[10px] text-ink-black/40 mt-1">
                                    📦 {record.items.length} 件
                                  </div>
                                </div>
                              </div>
                            </motion.div>
                          )
                        })}
                      </div>
                    )
                  })}
                </>
              )}
            </motion.div>

            {movingRecords.length > 0 && (
              <div className="absolute bottom-3 left-3 px-3 py-1.5 bg-white/90 border-2 border-ink-black text-xs font-bold text-ink-black">
                {Math.round(scale * 100)}%
              </div>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showMemberModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={() => setShowMemberModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-wall-cream border-4 border-ink-black w-full max-w-md relative"
              style={{ boxShadow: '6px 6px 0 #1A1A1A' }}
              onClick={(e) => e.stopPropagation()}
            >
              <Tape color="yellow" rotate={-3} width={80} className="top-0 left-6" />
              <div className="pt-6 p-6">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="handwritten text-2xl text-ink-black">
                    {editingMember ? '编辑家庭成员' : '添加家庭成员'}
                  </h3>
                  <button
                    className="p-1 text-ink-black/50 hover:text-ink-black"
                    onClick={() => setShowMemberModal(false)}
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-ink-black mb-1.5">
                      姓名 / 称呼
                    </label>
                    <input
                      type="text"
                      value={memberForm.name}
                      onChange={(e) =>
                        setMemberForm({ ...memberForm, name: e.target.value })
                      }
                      placeholder="如：小明、姐姐、爸爸"
                      className="w-full px-3 py-2 bg-white border-3 border-ink-black text-ink-black placeholder:text-ink-black/30 focus:outline-none focus:ring-2 focus:ring-neon-orange"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-ink-black mb-1.5">
                      关系
                    </label>
                    <input
                      type="text"
                      value={memberForm.relation}
                      onChange={(e) =>
                        setMemberForm({ ...memberForm, relation: e.target.value })
                      }
                      placeholder="如：本人、弟弟、母亲、表哥"
                      className="w-full px-3 py-2 bg-white border-3 border-ink-black text-ink-black placeholder:text-ink-black/30 focus:outline-none focus:ring-2 focus:ring-neon-orange"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-ink-black mb-1.5">
                      头像颜色
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {COLOR_PALETTE.map((color) => (
                        <button
                          key={color}
                          className={`w-9 h-9 rounded-full border-3 transition-transform ${
                            memberForm.color === color
                              ? 'border-ink-black scale-110'
                              : 'border-ink-black/30 hover:scale-105'
                          }`}
                          style={{ backgroundColor: color }}
                          onClick={() => setMemberForm({ ...memberForm, color })}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-ink-black mb-1.5">
                      头像图标
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {EMOJI_OPTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          className={`w-10 h-10 rounded-full border-3 flex items-center justify-center text-lg transition-all ${
                            memberForm.emoji === emoji
                              ? 'border-ink-black scale-110 bg-white'
                              : 'border-ink-black/30 bg-white/50 hover:scale-105'
                          }`}
                          onClick={() => setMemberForm({ ...memberForm, emoji })}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t-2 border-dashed border-ink-black/20">
                    <div className="flex items-center gap-3 p-3 bg-white border-2 border-ink-black/30">
                      <div
                        className="w-12 h-12 rounded-full border-3 border-ink-black flex items-center justify-center text-2xl flex-shrink-0"
                        style={{ backgroundColor: memberForm.color }}
                      >
                        {memberForm.emoji}
                      </div>
                      <div>
                        <div className="font-bold text-ink-black">
                          {memberForm.name || '预览姓名'}
                        </div>
                        <div className="text-sm text-ink-black/50">
                          {memberForm.relation || '预览关系'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 mt-6">
                  <button
                    className="px-4 py-2 bg-white border-3 border-ink-black font-bold text-ink-black"
                    style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
                    onClick={() => setShowMemberModal(false)}
                  >
                    取消
                  </button>
                  <motion.button
                    className="inline-flex items-center gap-2 px-5 py-2 bg-electric-teal text-white font-bold border-3 border-ink-black disabled:opacity-50"
                    style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
                    onClick={handleSaveMember}
                    disabled={!memberForm.name.trim()}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Save size={16} />
                    保存
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAssignModal && assignTargetMember && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={() => {
              setShowAssignModal(false)
              setSelectedUnassigned(new Set())
              setAssignTargetMember(null)
            }}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-wall-cream border-4 border-ink-black w-full max-w-lg max-h-[80vh] overflow-hidden flex flex-col relative"
              style={{ boxShadow: '6px 6px 0 #1A1A1A' }}
              onClick={(e) => e.stopPropagation()}
            >
              <Tape color="teal" rotate={-3} width={80} className="top-0 left-6" />
              <div className="pt-6 px-6 pb-4 border-b-2 border-dashed border-ink-black/20">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="handwritten text-2xl text-ink-black">
                      批量分配记录
                    </h3>
                    <p className="text-sm text-ink-black/60 mt-1">
                      将选中的搬家记录归属到「
                      {familyMembers.find((m) => m.id === assignTargetMember)?.name || ''}
                      」
                    </p>
                  </div>
                  <button
                    className="p-1 text-ink-black/50 hover:text-ink-black"
                    onClick={() => {
                      setShowAssignModal(false)
                      setSelectedUnassigned(new Set())
                      setAssignTargetMember(null)
                    }}
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-4">
                {unassignedRecords.length === 0 ? (
                  <div className="text-center py-8 text-ink-black/50">
                    <CheckCircle2 size={36} className="mx-auto mb-2 opacity-40" />
                    所有记录都已归属家庭成员
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm text-ink-black/60">
                        共 {unassignedRecords.length} 条未归属记录
                      </span>
                      <button
                        className="text-xs text-neon-orange font-bold"
                        onClick={() => {
                          if (selectedUnassigned.size === unassignedRecords.length) {
                            setSelectedUnassigned(new Set())
                          } else {
                            setSelectedUnassigned(
                              new Set(unassignedRecords.map((r) => r.id)),
                            )
                          }
                        }}
                      >
                        {selectedUnassigned.size === unassignedRecords.length
                          ? '取消全选'
                          : '全选'}
                      </button>
                    </div>
                    <div className="space-y-2">
                      {unassignedRecords.map((record) => {
                        const checked = selectedUnassigned.has(record.id)
                        return (
                          <label
                            key={record.id}
                            className={`flex items-start gap-3 p-3 border-2 cursor-pointer transition-colors ${
                              checked
                                ? 'border-electric-teal bg-electric-teal/10'
                                : 'border-ink-black/30 bg-white hover:bg-wall-cream/50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const next = new Set(selectedUnassigned)
                                if (checked) next.delete(record.id)
                                else next.add(record.id)
                                setSelectedUnassigned(next)
                              }}
                              className="mt-1 w-4 h-4 accent-electric-teal"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 text-xs text-ink-black/50 mb-1">
                                <Calendar size={12} />
                                {record.moveDate}
                              </div>
                              <div className="flex items-center gap-1 text-sm text-ink-black mb-1">
                                <MapPin size={12} className="text-neon-pink" />
                                <span className="truncate">{record.fromAddress}</span>
                                <span className="text-ink-black/30">→</span>
                                <span className="truncate">{record.toAddress}</span>
                              </div>
                              <p className="text-xs text-ink-black/60 truncate">
                                {record.description}
                              </p>
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  </>
                )}
              </div>

              <div className="px-6 py-4 border-t-2 border-dashed border-ink-black/20">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-ink-black/60">
                    已选择 {selectedUnassigned.size} 条
                  </span>
                  <div className="flex gap-2">
                    <button
                      className="px-4 py-2 bg-white border-3 border-ink-black font-bold text-ink-black"
                      style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
                      onClick={() => {
                        setShowAssignModal(false)
                        setSelectedUnassigned(new Set())
                        setAssignTargetMember(null)
                      }}
                    >
                      取消
                    </button>
                    <motion.button
                      className="inline-flex items-center gap-2 px-5 py-2 bg-neon-orange text-white font-bold border-3 border-ink-black disabled:opacity-50"
                      style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
                      onClick={handleBatchAssign}
                      disabled={selectedUnassigned.size === 0}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <CheckCircle2 size={16} />
                      确认分配
                    </motion.button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showRecordAssign && assignRecordId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={() => {
              setShowRecordAssign(false)
              setAssignRecordId(null)
              setSelectedRecord(null)
            }}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-wall-cream border-4 border-ink-black w-full max-w-md relative"
              style={{ boxShadow: '6px 6px 0 #1A1A1A' }}
              onClick={(e) => e.stopPropagation()}
            >
              <Tape color="orange" rotate={-3} width={80} className="top-0 left-6" />
              <div className="pt-6 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="handwritten text-2xl text-ink-black">
                    修改归属成员
                  </h3>
                  <button
                    className="p-1 text-ink-black/50 hover:text-ink-black"
                    onClick={() => {
                      setShowRecordAssign(false)
                      setAssignRecordId(null)
                      setSelectedRecord(null)
                    }}
                  >
                    <X size={20} />
                  </button>
                </div>

                {selectedRecord && (
                  <div className="mb-5 p-3 bg-white border-2 border-ink-black/30">
                    <div className="flex items-center gap-2 text-xs text-ink-black/50 mb-1">
                      <Calendar size={12} />
                      {selectedRecord.moveDate}
                    </div>
                    <div className="flex items-center gap-1 text-sm text-ink-black">
                      <MapPin size={12} className="text-neon-pink" />
                      <span className="truncate">{selectedRecord.fromAddress}</span>
                      <span className="text-ink-black/30">→</span>
                      <span className="truncate">{selectedRecord.toAddress}</span>
                    </div>
                  </div>
                )}

                <div className="space-y-2 max-h-60 overflow-y-auto">
                  <button
                    className={`w-full flex items-center gap-3 p-3 border-2 text-left transition-colors ${
                      !selectedRecord?.memberId
                        ? 'border-neon-orange bg-neon-orange/10'
                        : 'border-ink-black/30 bg-white hover:bg-wall-cream/50'
                    }`}
                    onClick={() => handleSingleAssign(assignRecordId, null)}
                  >
                    <div className="w-10 h-10 rounded-full border-2 border-ink-black flex items-center justify-center text-xl bg-gray-200">
                      ❓
                    </div>
                    <div>
                      <div className="font-bold text-ink-black">未归属</div>
                      <div className="text-xs text-ink-black/50">暂不分配给任何成员</div>
                    </div>
                  </button>
                  {familyMembers.map((member) => {
                    const active = selectedRecord?.memberId === member.id
                    return (
                      <button
                        key={member.id}
                        className={`w-full flex items-center gap-3 p-3 border-2 text-left transition-colors ${
                          active
                            ? 'border-ink-black'
                            : 'border-ink-black/30 bg-white hover:bg-wall-cream/50'
                        }`}
                        style={active ? { backgroundColor: `${member.color}20` } : {}}
                        onClick={() => handleSingleAssign(assignRecordId, member.id)}
                      >
                        <div
                          className="w-10 h-10 rounded-full border-2 border-ink-black flex items-center justify-center text-xl"
                          style={{ backgroundColor: member.color }}
                        >
                          {member.emoji}
                        </div>
                        <div>
                          <div className="font-bold text-ink-black">{member.name}</div>
                          <div className="text-xs text-ink-black/50">{member.relation}</div>
                        </div>
                      </button>
                    )
                  })}
                  {familyMembers.length === 0 && (
                    <div className="text-center py-4 text-sm text-ink-black/50">
                      还没有家庭成员，先去添加吧
                    </div>
                  )}
                </div>

                {familyMembers.length === 0 && (
                  <button
                    className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-neon-orange text-white font-bold border-3 border-ink-black"
                    style={{ boxShadow: '3px 3px 0 #1A1A1A' }}
                    onClick={() => {
                      setShowRecordAssign(false)
                      setAssignRecordId(null)
                      setSelectedRecord(null)
                      openAddMember()
                    }}
                  >
                    <Plus size={16} />
                    添加家庭成员
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageWrapper>
  )
}
