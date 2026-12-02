struct EntryPointParams_std140_0
{
    @align(16) amount_0 : f32,
};

@binding(0) @group(0) var<uniform> entryPointParams_0 : EntryPointParams_std140_0;
@binding(1) @group(0) var entryPointParams_original_0 : texture_2d<f32>;

@binding(2) @group(0) var entryPointParams_output_0 : texture_storage_2d<rgba16float, write>;

fn is_outside_texture_0( gid_0 : vec2<u32>,  original_0 : texture_2d<f32>) -> bool
{
    var w_0 : f32;
    var h_0 : f32;
    {var dim = textureDimensions((original_0));((w_0)) = f32(dim.x);((h_0)) = f32(dim.y);};
    var _S1 : bool;
    if(f32(gid_0.x) >= w_0)
    {
        _S1 = true;
    }
    else
    {
        _S1 = f32(gid_0.y) >= h_0;
    }
    return _S1;
}

fn unpremultiplied_0( color_0 : vec4<f32>) -> vec3<f32>
{
    var _S2 : f32 = color_0.w;
    var _S3 : vec3<f32>;
    if(_S2 > 0.0f)
    {
        _S3 = color_0.xyz / vec3<f32>(_S2);
    }
    else
    {
        _S3 = vec3<f32>(0.0f);
    }
    return _S3;
}

fn srgb_to_linear_0( encoded_0 : vec3<f32>) -> vec3<f32>
{
    var magnitude_0 : vec3<f32> = abs(encoded_0);
    return vec3<f32>((vec3<i32>(sign((encoded_0))))) * select(pow((magnitude_0 + vec3<f32>(0.05499999970197678f)) / vec3<f32>(1.0549999475479126f), vec3<f32>(2.40000009536743164f)), magnitude_0 / vec3<f32>(12.92000007629394531f), magnitude_0 <= vec3<f32>(0.04044999927282333f));
}

fn min_channel_0( color_1 : vec3<f32>) -> f32
{
    return min(color_1.x, min(color_1.y, color_1.z));
}

fn max_channel_0( color_2 : vec3<f32>) -> f32
{
    return max(color_2.x, max(color_2.y, color_2.z));
}

fn clamp_to_original_range_0( adjusted_0 : vec3<f32>,  original_1 : vec3<f32>) -> vec3<f32>
{
    return clamp(adjusted_0, vec3<f32>(min(0.0f, min_channel_0(original_1))), vec3<f32>(max(1.0f, max_channel_0(original_1))));
}

fn linear_to_srgb_0( linear_0 : vec3<f32>) -> vec3<f32>
{
    var magnitude_1 : vec3<f32> = abs(linear_0);
    return vec3<f32>((vec3<i32>(sign((linear_0))))) * select(vec3<f32>(1.0549999475479126f) * pow(magnitude_1, vec3<f32>(0.4166666567325592f)) - vec3<f32>(0.05499999970197678f), magnitude_1 * vec3<f32>(12.92000007629394531f), magnitude_1 <= vec3<f32>(0.00313080009073019f));
}

@compute
@workgroup_size(16, 16, 1)
fn vibrance(@builtin(global_invocation_id) gid_1 : vec3<u32>)
{
    var gid_2 : vec2<u32> = gid_1.xy;
    if(is_outside_texture_0(gid_2, entryPointParams_original_0))
    {
        return;
    }
    var _S4 : vec3<i32> = vec3<i32>(vec3<u32>(gid_2, u32(0)));
    var _S5 : vec4<f32> = (textureLoad((entryPointParams_original_0), ((_S4)).xy, ((_S4)).z));
    var linear_1 : vec3<f32> = srgb_to_linear_0(unpremultiplied_0(_S5));
    var _S6 : f32 = min(0.0f, min_channel_0(linear_1));
    var _S7 : f32 = max(1.0f, max_channel_0(linear_1));
    var clamped_0 : vec3<f32> = clamp(linear_1, vec3<f32>((_S6 + 0.00009999999747379f)), vec3<f32>((_S7 - 0.00009999999747379f)));
    var gray_0 : f32 = dot(vec3<f32>(0.33333000540733337f), clamped_0);
    var _S8 : vec3<f32> = vec3<f32>(gray_0);
    var _S9 : vec3<f32> = clamped_0 - _S8;
    var _S10 : f32 = gray_0 - _S6;
    var chroma_0 : vec3<f32> = max(_S9 / vec3<f32>((_S7 - gray_0)), (_S8 - clamped_0) / vec3<f32>(_S10));
    var s_0 : f32 = max_channel_0(chroma_0);
    var _S11 : f32 = clamped_0.y;
    var skin_0 : f32 = 0.15000000596046448f + 0.69999998807907104f * saturate(4.0f * (1.0f - chroma_0.x) * min(clamped_0.x - _S11, 2.0f * _S11 - clamped_0.z) / _S10);
    var a_0 : f32 = clamp(entryPointParams_0.amount_0, -1.0f, 1.0f);
    var coefficients_0 : vec4<f32>;
    if(a_0 < 0.0f)
    {
        coefficients_0 = vec4<f32>(a_0, - a_0, a_0, 0.0f);
    }
    else
    {
        var _S12 : f32 = 4.5f * a_0 * a_0;
        var _S13 : f32 = _S12 * a_0;
        coefficients_0 = vec4<f32>(3.0f * a_0, -1.5f * a_0 - _S12, -0.5f * a_0 + _S13, - a_0 + _S12 - _S13);
    }
    var _S14 : f32 = s_0 * s_0;
    var _S15 : f32 = _S5.w;
    textureStore((entryPointParams_output_0), (gid_2), (vec4<f32>(vec3<f32>(_S15) * linear_to_srgb_0(clamp_to_original_range_0(clamped_0 + vec3<f32>(((1.0f - skin_0) * dot(coefficients_0, vec4<f32>(1.0f, s_0, _S14, _S14 * s_0)))) * _S9, linear_1) + (linear_1 - clamped_0)), _S15)));
    return;
}

