/** 插件 UI 预置中文（extract 时自动填入 target） */
module.exports = {
  // --- MainMenu ---
  Items: '物品',
  Wear: '穿戴',
  Skills: '技能',
  Options: '选项',
  Save: '保存',
  Load: '读取',
  Sanctum: '圣所',
  Quit: '退出',
  'Current States': '当前状态',
  '    Str    Nim    Spe    Sen    Mys    Res    Ins    Ero':
    '    力      敏      速      感      魔      抗      意      色',
  'To Title': '返回标题',
  'Quit Game': '退出游戏',
  'Return to Game': '返回游戏',

  // --- SceneEquip ---
  Remove: '卸下',
  'Remove All': '全部卸下',
  'Wear Any': '自动穿戴',
  'Save Set': '保存套装',
  'Load Set': '加载套装',
  'Rename Set': '重命名套装',
  'Clear Set': '清空套装',
  "(Don't wear anything)": '（不穿戴任何物品）',

  // --- SelectItem / Skill ---
  '(No usable skills)': '（无可用技能）',
  '(No usable items)': '（无可用物品）',

  // --- SaveFile ---
  'Delete which file?': '删除哪个存档？',
  'Save to which file? You can apply a custom label to your\nsavefile by:\n\n':
    '保存到哪个存档？你可以为存档设置自定义标签：\n\n',
  'Save to which file? (Browsing local files. Quit to title to\n':
    '保存到哪个存档？（正在浏览本地文件。返回标题可\n',
  'reset.) You can apply a custom label to your savefile by:\n\n':
    '重置。）你可以为存档设置自定义标签：\n\n',
  'Keyboard/ Controller: Hold [←] or [→], then select slot.\n':
    '键盘/手柄：按住 [←] 或 [→] 后选择槽位。\n',
  'Mouse/ Android: Click and hold on slot.': '鼠标/Android：点击并按住槽位。',
  'Load which file?': '读取哪个存档？',
  'Load which file? (Browsing local files. Quit to title to\nreset.)':
    '读取哪个存档？（正在浏览本地文件。返回标题可重置。）',
  ' (Autosave)': '（自动存档）',

  // --- HealthBar ---
  Str: '力',
  Nim: '敏',
  Spe: '速',
  Sen: '感',
  Mys: '魔',
  Res: '抗',
  Ins: '意',
  Ero: '色',
  Credits: '金钱',
  Location: '位置',

  // --- SceneOptions menus ---
  '> General Settings': '> 通用设置',
  '> Audio Settings': '> 音频设置',
  '> Change Keyboard Bindings': '> 更改键盘绑定',
  '> Change Gamepad Bindings': '> 更改手柄绑定',
  '> Delete Savefiles': '> 删除存档',
  'Fleshy Sounds': '肉体音效',
  'Full Screen': '全屏',
  'Screen Resolution': '屏幕分辨率',
  'HUD Buttons': 'HUD 按钮',
  'Offset HUD Buttons': '偏移 HUD 按钮',
  'Player Portrait': '玩家立绘',
  'NPC Portraits': 'NPC 立绘',
  'Use Gamepad': '使用手柄',
  'Window Focus Gamepad': '窗口失焦时仍响应手柄',
  'Savefile Label': '存档标签',
  Up: '上',
  Left: '左',
  Down: '下',
  Right: '右',
  'Page Up': '上翻页',
  'Page Down': '下翻页',
  Confirm: '确认',
  'Cancel/Menu': '取消/菜单',
  'Log Display': '日志显示',
  Seek: '搜寻',
  '> Reset to Previous Keys': '> 恢复进入菜单前的键位',
  '> Reset to Default Keys': '> 恢复默认键位',

  // --- SceneOptions help ---
  'Change sound effect volume.': '更改音效音量。',
  'Change ambient background sound volume.': '更改环境背景音量。',
  'Toggle between fullscreen or window view.': '在全屏与窗口模式之间切换。',
  'Show or hide mouse/touchpad buttons.\n\nTurn this on if you want to be able to play using only mouse or touchpad (keyboard/gamepad controls will still work.)':
    '显示或隐藏鼠标/触控板按钮。\n\n开启后可用纯鼠标或触控板游玩（键盘/手柄仍可用。）',
  'Choose how far to offset touch buttons to the left.': '选择触控按钮向左偏移的距离。',
  "Show or hide the main character's portrait on the right side of the screen.":
    '显示或隐藏屏幕右侧的主角立绘。',
  "Show or hide NPC portraits when talking to NPC's or during events.":
    '显示或隐藏与 NPC 对话或事件中的 NPC 立绘。',
  'Choose whether to use default or customized savefile label when saving. If a custom label has not yet been inputted, the game will use the default label.\n\nNote: Inputting a new custom label will always use that label.':
    '选择保存时使用默认还是自定义存档标签。若尚未输入自定义标签，将使用默认标签。\n\n注意：输入新自定义标签后将始终使用该标签。',
  'Allows use of connected gamepads and joysticks to control the game.\n\nTurn this off if such devices are interfering with the game, or you want to use an external program to handle your controller inputs.':
    '允许使用已连接的手柄/摇杆控制游戏。\n\n若设备干扰游戏，或你想用外部程序处理手柄输入，可关闭此项。',
  'Change window resolution scaling.\n\nWill only expand as large as the available screen size.':
    '更改窗口分辨率缩放。\n\n最大不超过屏幕可用尺寸。',
  "Allow gamepad to function when game window isn't active.":
    '允许在游戏窗口未激活时仍响应手柄。',
  'Prevent playing of unsettling fleshy sounds.': '禁止播放令人不适的肉体音效。',
  'Play sound effects.': '播放音效。',
  'Play ambient background sounds.': '播放环境背景音。',
  'Delete unneeded savefiles.': '删除不需要的存档。',
  'Change current bindings for keyboard.': '更改当前键盘绑定。',
  'Change current bindings for gamepad.': '更改当前手柄绑定。',
  'Change gameplay settings.': '更改游戏玩法设置。',
  'Change audio settings.': '更改音频设置。',
};
