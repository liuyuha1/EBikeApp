import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Action, form, Label, Progress, useCommand } from '../../components/Care';
import { Card, SpringPressable, ui } from '../../components/UI';
import type { Preset } from '../../protocol/ebikeProtocol';
import { useEbike } from '../../store/EbikeContext';

export default function OtaPanel() {
  const {theme,controller,ota,api,connected}=useEbike();
  const {run,busy,confirm}=useCommand();
  const [list,setList]=useState<Preset[]>();
  const [error,setError]=useState('');
  const [reload,setReload]=useState(0);
  const staged=ota?.staged;
  const locked=busy || ['starting','downloading','checking','flashing','updating'].includes(ota?.stage ?? '');
  useEffect(()=>{
    let active=true;
    controller.otaPresets().then(({presets})=>{
      if (active) { setList(presets);setError(''); }
    }).catch(e=>{if(active) setError(String(e));});
    return ()=>{active=false;};
  },[controller,reload]);
  async function upload() {
    const result=await DocumentPicker.getDocumentAsync({type:'*/*',multiple:false,copyToCacheDirectory:true,base64:false});
    if (result.canceled) return;
    const {name,uri,file:browserFile}=result.assets[0];
    if (browserFile) URL.revokeObjectURL(uri);
    if (!/\.bin$/i.test(name)) throw new Error('请选择 .bin 固件文件');
    const file=browserFile ?? new File(uri);
    if (file.size<236 || file.size>59376) throw new Error('固件大小应为 236–59376 字节');
    await controller.otaUpload(name,await file.arrayBuffer());
  }
  return <>
    <Card style={form}>
      <View style={ui.between}>
        <Label style={ui.heading}>固件预设</Label>
        <Action label="刷新" tone="link" onPress={()=>setReload(n=>n+1)} />
      </View>
      {!!error && <Label subtle>{error}</Label>}
      {(list ?? ota?.presets ?? []).map(p=>{
        const selected=!!p.sha256 && staged?.sha256===p.sha256;
        return <SpringPressable key={p.id} disabled={locked || !p.available} onPress={()=>void run(()=>controller.otaSelect(p.id))}
          style={{gap:6,borderRadius:14,borderWidth:1,padding:12,borderColor:selected?theme.brand:theme.line,
            backgroundColor:selected?theme.brandSoft:theme.chipBg,opacity:p.available?1:0.55}}>
          <View style={ui.between}><Label>{p.label}</Label><Label subtle>{selected?'已选':p.available?'选择':'不可用'}</Label></View>
          <Label subtle>{p.uart} · {p.size} B · {p.filename}</Label>
          <Label subtle>{p.desc}</Label>
        </SpringPressable>;
      })}
      <Action label={api?'选择并上传本地 .bin':'选择本地 .bin · 模拟上传'} disabled={locked} onPress={()=>void run(upload)} />
    </Card>
    <Card style={form}>
      <Label style={ui.heading}>无线升级</Label>
      <Label>{staged?.filename || '尚未选择固件'}</Label>
      {staged && <Label subtle>{staged.size} B · CRC32 {staged.crc32_hex}</Label>}
      <Progress value={ota?.progress} />
      <Label subtle>{ota?.stage} · {ota?.message || '等待服务器'}</Label>
      <Action label="开始无线升级" tone="main" disabled={locked || !connected || !staged?.sha256}
        onPress={()=>{if(staged) confirm('开始无线升级',()=>controller.otaStart(staged.sha256),
          staged.filename+'\n请核对固件与车型，确认车辆静止且处于 0 档。升级期间请勿断电。');}} />
    </Card>
  </>;
}
