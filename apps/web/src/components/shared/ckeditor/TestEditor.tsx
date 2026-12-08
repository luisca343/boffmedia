"use client";
import React, { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { CKEditor } from "@ckeditor/ckeditor5-react";
import Editor from "./ckeditor.js"
import './styles.css'
import { sendToast } from '@/lib/toast';
import { rotomPOST } from '@/services/boffAPI';
import { DocumentsService } from '@/services/api/smartrotom/documentsService';
import { CreateNewsDto } from '@boffmedia/shared';

const editorConfiguration = {
    toolbar: {
        items: [
            'heading',
            '|',
            'bold',
            'underline',
            'strikethrough',
            'removeFormat',
            'fontSize',
            'fontColor',
            'fontBackgroundColor',
            'fontFamily',
            'findAndReplace',
            '|',
            'todoList',
            'bulletedList',
            'numberedList',
            'alignment',
            'outdent',
            'indent',
            'subscript',
            'superscript',
            '|',
            'imageInsert',
            'imageUpload',
            'blockQuote',
            'insertTable',
            'mediaEmbed',
            'undo',
            'redo',
            'code',
            'selectAll',
            'codeBlock',
            'htmlEmbed',
            'sourceEditing',
            'style',
            '|',
            'pageBreak',
            'showBlocks',
            'horizontalLine',
            'specialCharacters',
            'restrictedEditingException',
            'accessibilityHelp'
        ]
    },
    language: 'es',
    image: {
        toolbar: [
            'imageTextAlternative',
            'toggleImageCaption',
            'imageStyle:inline',
            'imageStyle:block',
            'imageStyle:side'
        ]
    },
    table: {
        contentToolbar: [
            'tableColumn',
            'tableRow',
            'mergeTableCells',
            'tableCellProperties'
        ]
    }
};

function createSaveButton (data: any, props: {
    updateNews: any; documentId: any; documentType: any; refresh: () => void; type?: string; getToken: () => string;
    untitled: string; savedToast: (title: string) => string;
}) {
    console.log("=== CREATE SAVE BUTTON ===");
    const endpoint = props.type === 'news' ? 'news' : 'save';
    const saveButton = document.createElement('button');
    saveButton.id = 'saveButton';
    saveButton.innerHTML = '💾';
    saveButton.classList.add('ck-button');
    saveButton.onclick = () => {
        const documentId = props.documentId;
        const h1 = data.match(/<h1>(.*?)<\/h1>/);
        let title = !h1 || h1[1] === '&nbsp;' ? props.untitled : h1[1];
        
        if(props.documentType === 1) {
            DocumentsService.updateActiveNews(documentId, {
                content: data,
                id: documentId,
                title: title || props.untitled,
              } as CreateNewsDto, props.getToken())
            .then(() => {
                if(props.refresh) props.refresh();
                if(props.updateNews) props.updateNews(props.documentId, data);
            }).catch((error) => {
                console.error("Error updating news content:", error);
            });
        } else rotomPOST(`/documents/${endpoint}/${documentId}`, { title, content: data, type: props.documentType })
            .then(() => {
                sendToast(props.savedToast(title));
                if(props.refresh) props.refresh();
                if(props.updateNews) props.updateNews(props.documentId, data);
            });
    };
    return saveButton;
};

/**
 * Optional props (additive; the defaults keep the editor exactly as it was):
 * - `onDataChange(html)`: called with the editor's current HTML on every change,
 *   so a host that saves the body itself always has the latest text.
 * - `hideSaveButton`: skip the toolbar's own save button (the host saves).
 */
// @ts-ignore
function CustomEditor(props) {
    // Keep a mutable ref so the save button's onclick always reads the latest token,
    // even if CKEditor doesn't re-bind its event listeners after a React re-render.
    const tokenRef = useRef<string>(props.token ?? '');
    tokenRef.current = props.token ?? '';
    const t = useTranslations('common.editor');
    const untitled = t('untitled');
    const savedToast = (title: string) => t('saved', { title });

    if(!props.document) return null;
    const getToken = () => tokenRef.current;

    return (
        <CKEditor
            // @ts-ignore
            editor={Editor.Editor}
            config={editorConfiguration}
            data={props.document.content || ''}

            onReady={editor => {
                console.log('Editor is ready to use!', editor);
                const editorBarElement = document.querySelector('.ck-toolbar__items');
                if (props.readonly) {
                    editor.enableReadOnlyMode("sdfsedgd");
                    document.querySelector('.ck-editor__top')?.classList.add('hidden');
                }
                if (!props.hideSaveButton) {
                    const saveButton = createSaveButton(editor, { ...props, getToken, untitled, savedToast });
                    editorBarElement?.prepend(saveButton);
                }
            }}
            onChange={(event, editor) => {
                const data = editor.getData();
                if (props.onDataChange) props.onDataChange(data);
                if (props.hideSaveButton) return;
                // Recreate the save button
                const saveButton = document.getElementById('saveButton');
                if (saveButton) {
                    saveButton.remove();
                }
                const editorBarElement = document.querySelector('.ck-toolbar__items');
                const newSaveButton = createSaveButton(data, { ...props, getToken, untitled, savedToast });
                editorBarElement?.prepend(newSaveButton);
            }}
        />
    )
}

export default CustomEditor;