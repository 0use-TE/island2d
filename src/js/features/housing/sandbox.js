import { defineScene } from '../../core/sandbox.js';
defineScene({
  id: 'housing.cabin',
  feature: 'housing',
  name: '海风小筑',
  systems: ['09'],
  desc: '进屋、改造和布置小木屋。',
  setup() {
    const frame = document.createElement('iframe');
    frame.title = '海风小筑';
    frame.style =
      'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483647';
    frame.srcdoc =
      '<meta charset=utf-8><script type=module>import "/js/features/housing/ui.js"</script>';
    document.body.append(frame);
    frame.focus();
  },
});
